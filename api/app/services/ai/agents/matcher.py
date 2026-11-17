from collections import defaultdict

from app.db.repositories.comment import (
    CommentModel,
    CommentQueryModel,
    CommentRepository,
)
from app.db.repositories.file import FileQueryModel, FileRepository
from app.db.repositories.group import GroupModel, GroupRepository
from app.db.repositories.match import MatchRepository
from app.db.repositories.registration import (
    RegistrationModel,
    RegistrationQueryModel,
    RegistrationRepository,
)
from app.db.repositories.role import RoleRepository
from app.services.ai.tools import _dev_log, list_registrations, public_tool
from app.shared.ai import AICore
from pydantic import BaseModel


class Profile(BaseModel):
    registration: RegistrationModel
    comments: list[CommentModel]
    groups: list[GroupModel]


class SearchOutput(BaseModel):
    target_profile: Profile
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

    target_registration = await reg_repo.read(target_id)

    role = await RoleRepository(token).read(target_registration.role_id)
    match_roles = role.match_roles
    if len(match_roles) == 0:
        return SearchFailure(
            message="The target's role does not specify candidate roles to search through."
        )

    keywords = [kw for item in keywords for kw in item.split() if kw.isalnum()]
    _dev_log(f"Used keywords: {keywords}")

    combined_query = " | ".join(keywords)

    target_comments = await comment_repo.list(
        CommentQueryModel(registration_id=target_id)
    )
    target_groups = (await group_repo.list_by_registrations([target_id]))[0]
    target_profile = Profile(
        registration=target_registration,
        comments=target_comments,
        groups=target_groups,
    )

    # Find candidates and build profile models.

    candidate_profiles = []
    for candidate_role in match_roles:
        candidates = await match_repo.search_candidates(
            target_id,
            candidate_role,
            combined_query,
            [group.id for group in target_groups],
        )

        if not candidates:
            _dev_log(f"No candidates found for role {candidate_role}.")
            continue

        candidate_ids = [candidate.id for candidate in candidates]

        comments = await comment_repo.list(
            CommentQueryModel(registration_ids=candidate_ids)
        )
        comments_map = defaultdict(list)
        for comment in comments:
            comments_map[comment.registration_id].append(comment)

        groups = await group_repo.list_by_registrations(candidate_ids)
        groups_map = {candidate_ids[i]: groups for i, groups in enumerate(groups)}

        for candidate in candidates:
            profile = Profile(
                registration=candidate,
                comments=comments_map.get(candidate.id, []),
                groups=groups_map.get(candidate.id, []),
            )
            candidate_profiles.append(profile)

    return SearchOutput(
        target_profile=target_profile, candidate_profiles=candidate_profiles
    )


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

    target_registration = await reg_repo.read(target_id)

    role = await RoleRepository(token).read(target_registration.role_id)
    match_roles = role.match_roles
    if len(match_roles) == 0:
        return SearchFailure(
            message="The target's role does not specify candidate roles to search through."
        )

    target_comments = await comment_repo.list(
        CommentQueryModel(registration_id=target_id)
    )
    target_groups = (await group_repo.list_by_registrations([target_id]))[0]
    target_profile = Profile(
        registration=target_registration,
        comments=target_comments,
        groups=target_groups,
    )

    # Gather candidates and build profile models.

    candidates = await reg_repo.list(
        RegistrationQueryModel(
            roles=match_roles,
            groups=[g.id for g in target_groups],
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
    candidate_ids = [candidate.id for candidate in candidates]

    comments = await comment_repo.list(
        CommentQueryModel(registration_ids=candidate_ids)
    )
    comments_map = defaultdict(list)
    for comment in comments:
        comments_map[comment.registration_id].append(comment)

    groups = await group_repo.list_by_registrations(candidate_ids)
    groups_map = {candidate_ids[i]: groups for i, groups in enumerate(groups)}

    candidate_profiles = []
    for candidate in candidates:
        profile = Profile(
            registration=candidate,
            comments=comments_map.get(candidate.id, []),
            groups=groups_map.get(candidate.id, []),
        )
        candidate_profiles.append(profile)

    return SearchOutput(
        target_profile=target_profile, candidate_profiles=candidate_profiles
    )


async def file_search(ctx, target_id: str, query: str):
    _dev_log(f"File search tool called for {target_id}: {query}")

    token = ctx.deps.token
    reg_repo = RegistrationRepository(token)
    comment_repo = CommentRepository(token)
    group_repo = GroupRepository(token)

    if not await reg_repo.allows_ai(target_id):
        return SearchFailure(message="AI processing is disabled for this target.")

    target_registration = await reg_repo.read(target_id)

    role = await RoleRepository(token).read(target_registration.role_id)
    match_roles = role.match_roles
    if len(match_roles) == 0:
        return SearchFailure(
            message="The target's role does not specify candidate roles to search through."
        )

    target_comments = await comment_repo.list(
        CommentQueryModel(registration_id=target_id)
    )
    target_groups = (await group_repo.list_by_registrations([target_id]))[0]
    target_profile = Profile(
        registration=target_registration,
        comments=target_comments,
        groups=target_groups,
    )

    # Perform vector search and build candidate profiles.

    # Build a list of all registration IDs with the given roles, group, and assignment status.
    # TODO: Make this more efficient.
    all_registrations = await reg_repo.list(
        RegistrationQueryModel(
            roles=match_roles,
            groups=[g.id for g in target_groups],
            unassigned=True,
            allows_ai=True,
        )
    )

    embeddings = await AICore().create_embedding(query)
    files = await FileRepository(ctx.deps.token).list(
        FileQueryModel(
            embeddings=embeddings, registration_ids=[r.id for r in all_registrations]
        )
    )
    if len(files) == 0:
        return SearchFailure(message="No files found during vector search.")

    candidate_ids = [file.registration_id for file in files]
    registrations = await reg_repo.multi_read(candidate_ids)

    comments = await comment_repo.list(
        CommentQueryModel(registration_ids=candidate_ids)
    )
    comments_map = defaultdict(list)
    for comment in comments:
        comments_map[comment.registration_id].append(comment)

    groups = await group_repo.list_by_registrations(candidate_ids)
    groups_map = {candidate_ids[i]: groups for i, groups in enumerate(groups)}

    candidate_profiles = []
    for candidate in registrations:
        profile = Profile(
            registration=candidate,
            comments=comments_map.get(candidate.id, []),
            groups=groups_map.get(candidate.id, []),
        )
        candidate_profiles.append(profile)

    return SearchOutput(
        target_profile=target_profile, candidate_profiles=candidate_profiles
    )


@public_tool
async def display_matches(target_id: str, match_data: list[MatchOutput]):
    """
    Display match results on the user's screen. Call this after all other matching logic.
    This does not return anything, and simply triggers a UI event.
    """

    _dev_log("Display matches tool called.")
