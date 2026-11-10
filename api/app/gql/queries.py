import strawberry
from app.db.repositories.activity import (
    ActivityQueryModel,
    ActivityRepository,
    ActivityTypeQueryModel,
    ActivityTypeRepository,
)
from app.db.repositories.assignment import AssignmentQueryModel, AssignmentRepository
from app.db.repositories.comment import CommentQueryModel, CommentRepository
from app.db.repositories.group import GroupQueryModel, GroupRepository
from app.db.repositories.registration import (
    RegistrationQueryModel,
    RegistrationRepository,
)
from app.db.repositories.role import RoleQueryModel, RoleRepository
from app.db.repositories.user import UserRepository
from app.gql.types import (
    ActivityData,
    ActivityTypeData,
    AssignmentData,
    CommentData,
    GroupData,
    PersonData,
    RegistrationData,
    RoleData,
)


async def comment_list_resolver(
    info: strawberry.Info,
    registration_id: str | None = None,
    search_term: str | None = None,
    limit: int = 0,
    start: int = 0,
) -> list[CommentData]:
    """Resolve a list of comments."""
    query = CommentQueryModel(
        registration_id=registration_id,
        search_term=search_term,
        limit=limit,
        start=start,
    )
    comments = await CommentRepository(token=info.context.token).list(query)
    return [CommentData(**comment.model_dump(by_alias=True)) for comment in comments]


async def roles_resolver(
    info: strawberry.Info,
) -> list[RoleData]:
    """Get all roles. The RoleData resolver control what information is actually visible."""

    await info.context.require_auth()

    roles = await RoleRepository(token=info.context.token).list(RoleQueryModel())

    # By alias for private fields.
    return [RoleData(**role.model_dump(by_alias=True)) for role in roles]


async def person_resolver(
    info: strawberry.Info, id: str | None = None
) -> PersonData | None:
    """Resolve a person by ID, defaulting to the current user."""

    if not id:
        id = await info.context.subject_id

    person = await UserRepository(token=info.context.token).read(id)
    if not person:
        return None

    # Only expose a person whose registration the subject can already read.
    # Without this check, any user could look up any other user by ID and
    # read their name and email address.
    readable = await RegistrationRepository(info.context.token).read(
        person.registration_id
    )
    if not readable:
        return None

    return PersonData(**person.model_dump())


async def registration_resolver(
    info: strawberry.Info, id: str
) -> RegistrationData | None:
    """Resolve a registration by ID."""

    registration = await RegistrationRepository(token=info.context.token).read(id)
    if not registration:
        return None

    return RegistrationData.from_model(registration)


async def registration_list_resolver(
    info: strawberry.Info,
    roles: list[str] | None = None,
    status: str | None = None,
    group: str | None = None,
    search_term: str | None = None,
    only_assigned: bool = False,  # Assigned to current user.
    unassigned: bool = False,  # Assigned to nobody.
    only_with_files: bool = False,  # Must have attached files.
    allows_ai: bool = False,
    data_key: str | None = None,
    data_values: list[str] | None = None,
    limit: int = 0,
    start: int = 0,
) -> list[RegistrationData]:
    """
    List all registrations the user has read access to.
    Optionally filter by status, group, use a search term, or limit to directly assigned users.
    If no status is specified, all non-pending and non-rejected registrations are returned.
    Vector search can be enabled using the `semantic` parameter.
    This paginates, using an offset of `start` and a limit of `limit`.
    """

    query = RegistrationQueryModel(
        roles=roles,
        status=status,
        groups=group,
        search_term=search_term,
        only_assigned=only_assigned,
        unassigned=unassigned,
        only_with_files=only_with_files,
        allows_ai=allows_ai,
        data_key=data_key,
        data_values=data_values,
        limit=limit,
        start=start,
    )

    registrations = await RegistrationRepository(token=info.context.token).list(query)

    return [RegistrationData.from_model(reg) for reg in registrations]


async def assignment_resolver(info: strawberry.Info, id: str) -> AssignmentData | None:
    """Resolve an assignment by ID."""

    assignment = await AssignmentRepository(token=info.context.token).read(id)
    if not assignment:
        return None

    return AssignmentData.from_model(assignment)


async def assignment_list_resolver(
    info: strawberry.Info, id: str | None = None
) -> list[AssignmentData]:
    """
    Resolve a list of visible assignments.
    Optionally supply `id` to limit to assignments the user with that id is involved in.
    """

    if id:
        query = AssignmentQueryModel(registration_id=id)
    else:
        query = AssignmentQueryModel()

    assignments = await AssignmentRepository(token=info.context.token).list(query)

    return [AssignmentData.from_model(assignment) for assignment in assignments]


async def activity_resolver(info: strawberry.Info, id: str) -> ActivityData | None:
    """Resolve an activity by ID."""

    activity = await ActivityRepository(token=info.context.token).read(id)
    if not activity:
        return None

    return ActivityData(**activity.model_dump(by_alias=True))


async def activity_list_resolver(
    info: strawberry.Info, id: str | None = None
) -> list[ActivityData]:
    """
    Resolve a list of visible activities.
    Optionally supply `id` to limit to activities that the registration is involved in.
    """

    if id:
        query = ActivityQueryModel(registration_ids=[id])
    else:
        query = ActivityQueryModel()

    activities = await ActivityRepository(token=info.context.token).list(query)
    return [
        ActivityData(**activity.model_dump(by_alias=True)) for activity in activities
    ]


async def activity_types_resolver(
    info: strawberry.Info,
) -> list[ActivityTypeData]:
    """Resolve all activity types."""

    await info.context.require_auth()

    activity_types = await ActivityTypeRepository(token=info.context.token).list(
        ActivityTypeQueryModel()
    )
    return [
        ActivityTypeData(**activity_type.model_dump())
        for activity_type in activity_types
    ]


async def group_resolver(info: strawberry.Info, id: str) -> GroupData | None:
    """Resolve a group by ID."""

    await info.context.require_auth()

    group = await GroupRepository(token=info.context.token).read(id)
    if not group:
        return None

    return GroupData(**group.model_dump())


async def group_list_resolver(
    info: strawberry.Info,
) -> list[GroupData]:
    """Get all groups."""

    await info.context.require_auth()

    groups = await GroupRepository(token=info.context.token).list(GroupQueryModel())
    return [GroupData(**group.model_dump()) for group in groups]
