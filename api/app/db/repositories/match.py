from typing import TYPE_CHECKING

from app.db.models import (
    Group,
    GroupMemberLink,
    MatchCache,
    MatchFeedback,
    Preferences,
    Registration,
    Role,
    User,
)
from app.db.repositories.base import GenericRepository, QueryModel, no_audit
from app.exceptions import BadRequestError, NotFoundError, UnauthorizedError
from pydantic import BaseModel
from sqlalchemy import and_, delete, func, or_, select

if TYPE_CHECKING:
    from app.db.repositories.registration import RegistrationModel


class MatchOutput(BaseModel):
    target_id: str
    target_name: str
    target_role: str
    target_group: str | None = None
    candidate_id: str
    candidate_name: str
    candidate_role: str
    score: int
    summary: str


class MatchVote(BaseModel):
    target_id: str
    test_id: str
    positive: bool = True  # True for upvote, False for downvote.
    field: str | None = (
        None  # Vote on a certain registration data field. This is optional.
    )


class MatchQueryModel(QueryModel):
    pass


class MatchRepository(GenericRepository[MatchOutput, MatchQueryModel, MatchCache]):
    def __init__(self, token: str | None = None):
        super().__init__(token)
        from app.services.auth.authorization import AuthorizationService

        self.model = AuthorizationService()

    async def submit_feedback(self, vote: MatchVote) -> dict:
        user_id = await self.utils.subject_id
        writable_registrations = await self.utils.writable_registrations

        async with self.session() as session:
            stmt = (
                select(Registration.id)
                .where(Registration.id.in_([vote.target_id, vote.test_id]))
                .where(Registration.id.in_(writable_registrations))
            )
            accessible_participants = (await session.scalars(stmt)).fetchall()

            if not (
                vote.target_id in accessible_participants
                and vote.test_id in accessible_participants
            ):
                raise UnauthorizedError("Unauthorized")

            stmt = select(Registration).where(Registration.id == vote.test_id)
            test_registration = await session.scalar(stmt)
            if not test_registration:
                raise NotFoundError("Test registration not found")

            if (
                vote.field is not None
                and vote.field not in test_registration.data.keys()
            ):
                raise BadRequestError("Field not found")

            stmt = (
                select(MatchFeedback)
                .where(MatchFeedback.voter_id == user_id)
                .where(MatchFeedback.target_registration_id == vote.target_id)
                .where(MatchFeedback.test_registration_id == vote.test_id)
            )
            match_feedback = await session.scalar(stmt)

            if not match_feedback:
                raise NotFoundError("Can't vote on a match that hasn't been made.")

            score = 1 if vote.positive else -1
            weights = dict(match_feedback.score_weights or {})

            if vote.field is None:
                match_feedback.score = score
                stmt = (
                    delete(MatchCache)
                    .where(MatchCache.target_id == vote.target_id)
                    .where(MatchCache.candidate_id == vote.test_id)
                )
                await session.execute(stmt)
                await session.commit()
                await self.audit_log(vote.target_id, "match", "vote")
                return {"score": match_feedback.score, "weights": weights}

            weights[vote.field] = score
            match_feedback.score_weights = weights
            match_feedback.score = 0

            weights_sum = sum(weights.values())
            if weights_sum > 0:
                match_feedback.score = 1
            elif weights_sum < 0:
                match_feedback.score = -1

            await session.commit()
            await self.audit_log(vote.target_id, "match", "vote")
            return {"score": match_feedback.score, "weights": weights}

    @no_audit
    async def purge_matches(self, registration_id: str) -> None:
        """
        Purge cached matches.
        """
        async with self.session() as session:
            stmt = delete(MatchCache).where(
                or_(
                    MatchCache.target_id == registration_id,
                    MatchCache.candidate_id == registration_id,
                )
            )
            await session.execute(stmt)
            await session.commit()

    @no_audit
    async def search_candidates(
        self,
        target_id: str,
        candidate_role: str,
        kw_query: str,
        group_ids: list[str],
    ) -> list["RegistrationModel"]:
        """
        Search for candidate registrations, authorized for the current subject.
        """

        # Local import to prevent circular imports.
        # TODO: Why return RegistrationModel outside of its repo?
        from app.db.repositories.registration import RegistrationModel

        async with self.session() as session:
            stmt = (
                select(Registration)
                .where(Registration.id != target_id)
                .where(Registration.role_id == candidate_role)
                .where(Registration.status != "pending")
                .where(Registration.groups.any(Group.id.in_(group_ids)))
                .where(
                    Registration.search_vector.op("@@")(
                        func.to_tsquery("english", kw_query)
                    ),
                )
                .where(
                    ~Registration.user.has(
                        User.preferences.has(Preferences.allow_ai.is_(False))
                    )
                )
                .where(
                    and_(
                        ~Registration.assignments.any(),
                        ~Registration.led_assignments.any(),
                    )
                )
                .order_by(
                    func.ts_rank(
                        Registration.search_vector,
                        func.to_tsquery("english", kw_query),
                    ).desc()
                )
                .limit(15)
            )

            stmt = stmt.where(
                Registration.id.in_(await self.utils.readable_registrations)
            )

            results = await session.scalars(stmt)
            return [RegistrationModel.model_validate(result) for result in results]

    async def _create_output(self, matches: list[MatchCache]) -> list[MatchOutput]:
        """
        Build the flat output for a set of matches.

        Registration data, roles, and groups are fetched with explicit
        queries instead of eager-loaded ORM relationships.
        """
        registration_ids = set()
        for match in matches:
            registration_ids.add(match.target_id)
            if match.candidate_id:
                registration_ids.add(match.candidate_id)

        if not registration_ids:
            return []

        async with self.session() as session:
            reg_stmt = (
                select(Registration.id, Registration.data, Role.name)
                .join(Role, Role.id == Registration.role_id)
                .where(Registration.id.in_(registration_ids))
            )
            reg_rows = (await session.execute(reg_stmt)).all()
            reg_data = {row.id: row.data for row in reg_rows}
            role_names = {row.id: row.name for row in reg_rows}

            group_stmt = (
                select(GroupMemberLink.member_id, Group.name)
                .join(Group, Group.id == GroupMemberLink.group_id)
                .where(GroupMemberLink.member_id.in_(registration_ids))
            )
            group_rows = (await session.execute(group_stmt)).all()

        group_names: dict[str, str] = {}
        for member_id, group_name in group_rows:
            group_names.setdefault(member_id, group_name)

        def display_name(registration_id: str | None) -> str:
            data = reg_data.get(registration_id) or {}
            first = data.get("First Name", "")
            last = data.get("Last Name", "")
            return f"{first} {last}".strip() or "Unknown"

        outputs = []
        for match in matches:
            outputs.append(
                MatchOutput(
                    target_id=match.target_id,
                    target_name=display_name(match.target_id),
                    target_role=role_names.get(match.target_id, "Unknown"),
                    target_group=group_names.get(match.target_id, "Unknown"),
                    candidate_id=match.candidate_id,
                    candidate_name=display_name(match.candidate_id),
                    candidate_role=role_names.get(match.candidate_id, "Unknown"),
                    score=match.score,
                    summary=match.summary,
                )
            )
        return outputs

    async def list_matches(self) -> list[MatchOutput]:
        readable_registrations = await self.utils.readable_registrations
        stmt = (
            select(MatchCache)
            .where(MatchCache.target_id.in_(readable_registrations))
            .where(MatchCache.candidate_id.in_(readable_registrations))
            .where(MatchCache.score >= 8)
            .order_by(MatchCache.score.desc())
        )
        async with self.session() as session:
            matches = await session.scalars(stmt)
            outputs = await self._create_output(list(matches))

        await self.audit_log([output.target_id for output in outputs], "match", "read")
        return outputs

    async def my_matches(self) -> list[MatchOutput]:
        user_id = await self.utils.subject_id
        readable_registrations = await self.utils.readable_registrations

        registration_id = (
            select(User.registration_id).where(User.id == user_id).scalar_subquery()
        )

        stmt = (
            select(MatchCache)
            .where(MatchCache.target_id == registration_id)
            .where(MatchCache.candidate_id.in_(readable_registrations))
            .where(MatchCache.score >= 8)
            .order_by(MatchCache.score.desc())
        )
        async with self.session() as session:
            matches = await session.scalars(stmt)
            outputs = await self._create_output(list(matches))

        unique_outputs = []
        seen_candidates = set()
        for opt in outputs:
            if opt.candidate_id in seen_candidates:
                continue

            unique_outputs.append(opt)
            seen_candidates.add(opt.candidate_id)

        await self.audit_log([opt.target_id for opt in unique_outputs], "match", "read")

        return unique_outputs
