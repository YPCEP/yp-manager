import asyncio
from collections import defaultdict

from app.db.repositories.comment import (
    CommentModel,
    CommentQueryModel,
    CommentRepository,
)
from app.db.repositories.group import GroupModel, GroupRepository
from app.db.repositories.match import MatchRepository
from app.db.repositories.registration import (
    RegistrationModel,
    RegistrationQueryModel,
    RegistrationRepository,
)
from app.db.repositories.role import RoleRepository
from app.services.ai.tools import _dev_log, public_tool
from pydantic import BaseModel


class Profile(BaseModel):
    registration: RegistrationModel
    comments: list[CommentModel]
    groups: list[GroupModel]


class SearchOutput(BaseModel):
    candidate_profiles: list[Profile]


class MatchOutput(BaseModel):
    candidate_id: str
    candidate_name: str
    candidate_role: str
    score: int
    reason: str
    industry_alignment: str
    goals_alignment: str
    overall_fit: str


class SearchFailure(BaseModel):
    message: str


async def _build_profiles(
    comment_repo: CommentRepository,
    group_repo: GroupRepository,
    candidates: list[RegistrationModel],
) -> list[Profile]:
    """
    Fetch the comments and groups for a set of candidate registrations and
    assemble their profiles. The two lookups run concurrently.
    """

    candidate_ids = [candidate.id for candidate in candidates]

    comments, groups = await asyncio.gather(
        comment_repo.list(CommentQueryModel(registration_ids=candidate_ids)),
        group_repo.list_by_registrations(candidate_ids),
    )

    comments_map = defaultdict(list)
    for comment in comments:
        comments_map[comment.registration_id].append(comment)

    groups_map = {
        candidate_ids[i]: member_groups for i, member_groups in enumerate(groups)
    }

    return [
        Profile(
            registration=candidate,
            comments=comments_map.get(candidate.id, []),
            groups=groups_map.get(candidate.id, []),
        )
        for candidate in candidates
    ]


async def keyword_search(
    ctx, target_id: str, keywords: list[str]
) -> SearchOutput | SearchFailure:
    """
    Find smart matches for a registration using keyword search.
    """
    _dev_log(f"Keyword search tool called for {target_id}: {keywords}")

    if hasattr(ctx.deps, "match_count"):
        if ctx.deps.match_count >= 5:
            return SearchFailure(
                message="Limit of 5 opportunistic searches reached per session."
            )
        ctx.deps.match_count += 1

    token = ctx.deps.token
    reg_repo = RegistrationRepository(token)
    match_repo = MatchRepository(token)
    comment_repo = CommentRepository(token)
    group_repo = GroupRepository(token)

    if not await reg_repo.allows_ai(target_id):
        return SearchFailure(message="AI processing is disabled for this target.")

    # The target's registration and groups are independent lookups.
    target_registration, target_groups = await asyncio.gather(
        reg_repo.read(target_id),
        group_repo.list_by_registrations([target_id]),
    )

    role = await RoleRepository(token).read(target_registration.role_id)
    match_roles = role.match_roles
    if len(match_roles) == 0:
        return SearchFailure(
            message="The target's role does not specify candidate roles to search through."
        )

    keywords = [kw for item in keywords for kw in item.split() if kw.isalnum()]
    _dev_log(f"Used keywords: {keywords}")

    combined_query = " | ".join(keywords)
    target_group_ids = [group.id for group in target_groups[0]]

    # Search every candidate role concurrently.
    role_results = await asyncio.gather(
        *[
            match_repo.search_candidates(
                target_id,
                candidate_role,
                combined_query,
                target_group_ids,
            )
            for candidate_role in match_roles
        ]
    )

    # Build profile models from the search results.
    candidate_profiles = []
    for candidate_role, candidates in zip(match_roles, role_results):
        if not candidates:
            _dev_log(f"No candidates found for role {candidate_role}.")
            continue

        candidate_profiles.extend(
            await _build_profiles(comment_repo, group_repo, candidates)
        )

    return SearchOutput(candidate_profiles=candidate_profiles)


async def field_fuzzy_search(
    ctx, target_id: str, field: str, value: str
) -> SearchOutput | SearchFailure:
    """
    Search for candidates with a fuzzy match on a specific registration field.
    """
    _dev_log(f"Field fuzzy search tool called for {target_id}: {field}={value}")

    token = ctx.deps.token
    reg_repo = RegistrationRepository(token)
    comment_repo = CommentRepository(token)
    group_repo = GroupRepository(token)

    if not await reg_repo.allows_ai(target_id):
        return SearchFailure(message="AI processing is disabled for this target.")

    # The target's registration and groups are independent lookups.
    target_registration, target_groups = await asyncio.gather(
        reg_repo.read(target_id),
        group_repo.list_by_registrations([target_id]),
    )

    role = await RoleRepository(token).read(target_registration.role_id)
    match_roles = role.match_roles
    if len(match_roles) == 0:
        return SearchFailure(
            message="The target's role does not specify candidate roles to search through."
        )

    target_group_ids = [group.id for group in target_groups[0]]

    candidates = await reg_repo.list(
        RegistrationQueryModel(
            roles=match_roles,
            groups=target_group_ids,
            unassigned=True,
            allows_ai=True,
            fuzzy_key=field,
            fuzzy_value=value,
            limit=10,
        )
    )
    if not candidates:
        return SearchFailure(
            message=f"No candidates found for {field} matching: {value}."
        )

    candidate_profiles = await _build_profiles(comment_repo, group_repo, candidates)

    return SearchOutput(candidate_profiles=candidate_profiles)


@public_tool
async def display_matches(target_id: str, match_data: list[MatchOutput]):
    """
    Display match results on the user's screen. Call this after all other matching logic.
    This does not return anything, and simply triggers a UI event.
    """

    _dev_log("Display matches tool called.")
