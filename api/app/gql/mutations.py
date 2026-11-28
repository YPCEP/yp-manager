import datetime

import strawberry
from app.db.repositories.activity import ActivityRepository, ActivityTypeRepository
from app.db.repositories.assignment import AssignmentRepository
from app.db.repositories.comment import CommentRepository
from app.db.repositories.group import GroupRepository
from app.db.repositories.invitation import PendingInvitationRepository
from app.db.repositories.registration import (
    RegistrationRepository,
    RegistrationUpdateModel,
)
from app.db.repositories.role import RoleRepository
from app.db.repositories.user import UserRepository
from strawberry.scalars import JSON


@strawberry.input
class RoleInput:
    """Represents the input for creating or updating a role."""

    id: str | None = None
    name: str | None = None
    flags: list[str] | None = None
    can_read_ids: list[str] | None = None
    can_write_ids: list[str] | None = None
    features: list[str] | None = None
    match_roles: list[str] | None = None


@strawberry.input
class PersonInput:
    """Represents the input for creating or updating a person."""

    id: str | None = None
    first_name: str | None = None
    last_name: str | None = None
    email: str | None = None
    registration_id: str | None = None


@strawberry.input
class RegistrationInput:
    """Represents the input for creating or updating a registration record."""

    id: str | None = None
    status: str | None = None
    data: JSON | None = None
    group: str | None = None
    role: str | None = None


@strawberry.input
class GroupInput:
    """Represents the input for creating or updating a group."""

    id: str | None = None
    name: str | None = None
    leaders: list[str] | None = None
    registrations_open: bool | None = None


@strawberry.input
class CommentInput:
    """Represents the input for creating or updating a comment."""

    id: str | None = None
    content: str | None = None
    comment_date: datetime.datetime | None = None
    registration_id: str | None = None


@strawberry.input
class AssignmentInput:
    """Represents the input for creating or updating an assignment."""

    id: str | None = None
    parent_id: str | None = None
    child_id: str | None = None
    type: str | None = None


@strawberry.input
class ActivityTypeInput:
    """Represents the input for creating or updating an activity type."""

    id: str | None = None
    name: str | None = None
    description: str | None = None
    category: str | None = None
    fields: JSON | None = None
    required_role_ids: list[str] | None = None
    sort_order: int | None = None


@strawberry.input
class ActivityInput:
    """Represents the input for creating or updating a specific activity instance."""

    id: str | None = None
    date: datetime.datetime | None = None
    assigned_to_id: str | None = None
    assigned_by_id: str | None = None
    assigned_by_name: str | None = None
    type_id: str | None = None
    notes: str | None = None
    data: JSON | None = None


@strawberry.type
class PersonMutation:
    @strawberry.mutation()
    async def proxy(self, info: strawberry.Info, role: str) -> bool:
        repo = UserRepository(info.context.token)
        return await repo.update_proxy(role=role)


@strawberry.type
class RegistrationMutation:
    @strawberry.mutation()
    async def write(
        self, info: strawberry.Info, registration: RegistrationInput
    ) -> bool:
        """Write data to a registration."""
        repo = RegistrationRepository(info.context.token)
        return await repo.update(
            RegistrationUpdateModel(
                id=registration.id,
                data=registration.data,
                status=registration.status,
                group=registration.group,
                role=registration.role,
            )
        )

    @strawberry.mutation()
    async def activate(
        self, info: strawberry.Info, registration: RegistrationInput
    ) -> bool:
        """Approve the registration and create a user for it."""
        repo = RegistrationRepository(info.context.token)
        return await repo.activate(id=registration.id)


@strawberry.type
class GroupMutation:
    @strawberry.mutation()
    async def create(self, info: strawberry.Info, group: GroupInput) -> str:
        """
        Create a new group. Returns the ID as a string.
        """
        repo = GroupRepository(info.context.token)
        return await repo.create(name=group.name, leaders=group.leaders)

    @strawberry.mutation()
    async def write(self, info: strawberry.Info, group: GroupInput) -> bool:
        """
        Modify an existing group. Returns True if successful.
        """
        repo = GroupRepository(info.context.token)
        return await repo.update(
            id=group.id,
            name=group.name,
            leaders=group.leaders,
            registrations_open=group.registrations_open,
        )

    @strawberry.mutation()
    async def delete(self, info: strawberry.Info, group: GroupInput) -> bool:
        """
        Delete an existing group. Returns True if successful.
        """
        repo = GroupRepository(info.context.token)
        return await repo.delete(id=group.id)


@strawberry.type
class CommentMutation:
    @strawberry.mutation()
    async def create(self, info: strawberry.Info, comment: CommentInput) -> str | None:
        """
        Create a new comment. Returns the ID as a string.
        """
        repo = CommentRepository(info.context.token)
        return await repo.create(
            content=comment.content, registration_id=comment.registration_id
        )

    @strawberry.mutation()
    async def subscribe(self, info: strawberry.Info, registration_id: str) -> bool:
        """Subscribe to comments on a registration."""
        repo = CommentRepository(info.context.token)
        return await repo.subscribe(registration_id)

    @strawberry.mutation()
    async def unsubscribe(self, info: strawberry.Info, registration_id: str) -> bool:
        """Unsubscribe from comments on a registration."""
        repo = CommentRepository(info.context.token)
        return await repo.unsubscribe(registration_id)

    @strawberry.mutation()
    async def delete(self, info: strawberry.Info, comment: CommentInput) -> bool:
        """
        Delete a comment. Returns True if successful.
        """
        repo = CommentRepository(info.context.token)
        return await repo.delete(comment.id)


@strawberry.type
class AssignmentMutation:
    @strawberry.mutation()
    async def create(
        self, info: strawberry.Info, assignment: AssignmentInput
    ) -> str | None:
        """
        Create a new assignment. Returns the ID as a string.
        """
        repo = AssignmentRepository(info.context.token)
        return await repo.create(
            parent_id=assignment.parent_id,
            child_id=assignment.child_id,
            type=assignment.type if assignment.type else "default",
        )

    @strawberry.mutation()
    async def delete(self, info: strawberry.Info, assignment: AssignmentInput) -> bool:
        """
        Delete a assignment. Returns True if successful.
        """
        repo = AssignmentRepository(info.context.token)
        return await repo.delete(id=assignment.id)


@strawberry.type
class ActivityMutation:
    @strawberry.mutation()
    async def create(
        self, info: strawberry.Info, activity: ActivityInput
    ) -> str | None:
        """
        Create a new activity. Returns the ID as a string.

        Authorization:
        User must have write access to the assigned_to person AND the assigned_by person (unless write-in name exists).
        """
        repo = ActivityRepository(info.context.token)
        return await repo.create(
            type_id=activity.type_id,
            date=activity.date,
            assigned_to_id=activity.assigned_to_id,
            assigned_by_id=activity.assigned_by_id,
            assigned_by_name=activity.assigned_by_name,
            notes=activity.notes,
            data=activity.data,
        )

    @strawberry.mutation()
    async def write(self, info: strawberry.Info, activity: ActivityInput) -> bool:
        """
        Write to an activity. Returns True if successful.
        assigned_to_id cannot be changed.

        Authorization:
        User must have write access to the assigned_to OR assigned_by person.
        """
        repo = ActivityRepository(info.context.token)
        return await repo.update(
            id=activity.id,
            date=activity.date,
            assigned_by_id=activity.assigned_by_id,
            assigned_by_name=activity.assigned_by_name,
            type_id=activity.type_id,
            notes=activity.notes,
            data=activity.data,
        )

    @strawberry.mutation()
    async def delete(self, info: strawberry.Info, id: str) -> bool:
        """
        Delete an activity. Returns True if successful.

        Authorization:
        User must have write access to the assigned_to OR assigned_by person.
        """
        repo = ActivityRepository(info.context.token)
        return await repo.delete(id=id)


@strawberry.type
class RoleMutation:
    @strawberry.mutation()
    async def create(self, info: strawberry.Info, role: RoleInput) -> str:
        """
        Create a new role. Returns the ID as a string.
        """
        repo = RoleRepository(info.context.token)
        return await repo.create(
            name=role.name,
            flags=role.flags,
            can_read_ids=role.can_read_ids,
            can_write_ids=role.can_write_ids,
            features=role.features,
            match_roles=role.match_roles,
        )

    @strawberry.mutation()
    async def write(self, info: strawberry.Info, role: RoleInput) -> bool:
        """
        Modify an existing role. Returns True if successful.
        Protected and locked flags cannot be changed through the API.
        """
        repo = RoleRepository(info.context.token)
        return await repo.update(
            id=role.id,
            name=role.name,
            flags=role.flags,
            can_read_ids=role.can_read_ids,
            can_write_ids=role.can_write_ids,
            features=role.features,
            match_roles=role.match_roles,
        )

    @strawberry.mutation()
    async def delete(self, info: strawberry.Info, role: RoleInput) -> bool:
        """
        Delete an existing role. Returns True if successful.
        This fails when the role is protected, locked, or still in use.
        """
        repo = RoleRepository(info.context.token)
        return await repo.delete(id=role.id)

    @strawberry.mutation()
    async def merge(
        self, info: strawberry.Info, source_id: str, target_id: str
    ) -> bool:
        """
        Move everything referencing the source role to the target role.
        Returns True if successful. Use this before deleting an in-use role.
        """
        repo = RoleRepository(info.context.token)
        return await repo.merge(source_id=source_id, target_id=target_id)


@strawberry.type
class ActivityTypeMutation:
    @strawberry.mutation()
    async def create(
        self, info: strawberry.Info, activity_type: ActivityTypeInput
    ) -> str:
        """
        Create a new activity type. Returns the ID as a string.
        """
        repo = ActivityTypeRepository(info.context.token)
        return await repo.create(
            name=activity_type.name,
            description=activity_type.description,
            category=activity_type.category,
            fields=activity_type.fields,
            required_role_ids=activity_type.required_role_ids,
        )

    @strawberry.mutation()
    async def write(
        self, info: strawberry.Info, activity_type: ActivityTypeInput
    ) -> bool:
        """
        Modify an existing activity type. Returns True if successful.
        """
        repo = ActivityTypeRepository(info.context.token)
        return await repo.update(
            id=activity_type.id,
            name=activity_type.name,
            description=activity_type.description,
            category=activity_type.category,
            fields=activity_type.fields,
            required_role_ids=activity_type.required_role_ids,
            sort_order=activity_type.sort_order,
        )

    @strawberry.mutation()
    async def update_order(self, info: strawberry.Info, ids: list[str]) -> bool:
        """
        Update the order of activity types.
        """
        repo = ActivityTypeRepository(info.context.token)
        return await repo.update_order(ids=ids)

    @strawberry.mutation()
    async def delete(
        self, info: strawberry.Info, activity_type: ActivityTypeInput
    ) -> bool:
        """
        Delete an existing activity type. Returns True if successful.
        """
        repo = ActivityTypeRepository(info.context.token)
        return await repo.delete(id=activity_type.id)


@strawberry.type
class InvitationMutation:
    @strawberry.mutation()
    async def delete(self, info: strawberry.Info, id: str) -> bool:
        """
        Delete an existing pending invitation. Returns True if successful.
        """
        repo = PendingInvitationRepository(info.context.token)
        return await repo.delete(id=id)
