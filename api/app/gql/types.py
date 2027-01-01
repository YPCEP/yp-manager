import datetime
import functools
from typing import Annotated, Union

import strawberry
from app.db.repositories.assignment import AssignmentModel
from app.db.repositories.comment import CommentRepository
from app.db.repositories.email import EmailModel, EmailRepository
from app.db.repositories.group import GroupRepository
from app.db.repositories.invitation import (
    PendingInvitationQueryModel,
    PendingInvitationRepository,
)
from app.db.repositories.registration import RegistrationModel, RegistrationRepository
from strawberry.scalars import JSON


async def _is_role_own(info: strawberry.Info, check_role: str):
    """
    Utility to check if the current user has the given role.
    The check is true if either the proxy role OR the true role matches.
    Users with the role_config feature can see every role's private fields.
    """
    if await info.context.check_feature("role_config", error_on_fail=False):
        return True

    own_role = await info.context.subject_role
    own_true_role = await info.context.subject_true_role
    return check_role == own_role or check_role == own_true_role


def only_own_role(resolver):
    """
    Field resolver decorator that only exposes the value when the role
    belongs to the current user. Otherwise, it resolves to an empty list.
    """

    @strawberry.field()
    @functools.wraps(resolver)
    async def wrapper(self, info: strawberry.Info, parent):
        if not await _is_role_own(info, parent.id):
            return []

        return await resolver(self, info, parent)

    return wrapper


@strawberry.type
class RoleData:
    """Represents a user role with its permissions."""

    id: str
    name: str
    flags: list[str]

    # Read-only safety flags. These are only changed directly in the database.
    protected: bool
    locked: bool

    # Private internal fields that are resolved with methods after authorization
    can_read_ids_intern: strawberry.Private[list[str]]
    can_write_ids_intern: strawberry.Private[list[str]]
    features_intern: strawberry.Private[list[str]]
    match_roles_intern: strawberry.Private[list[str]]

    @only_own_role
    async def can_read_ids(
        self, info: strawberry.Info, parent: strawberry.Parent["RoleData"]
    ) -> list[str]:
        return parent.can_read_ids_intern

    @only_own_role
    async def can_write_ids(
        self, info: strawberry.Info, parent: strawberry.Parent["RoleData"]
    ) -> list[str]:
        return parent.can_write_ids_intern

    @only_own_role
    async def features(
        self, info: strawberry.Info, parent: strawberry.Parent["RoleData"]
    ) -> list[str]:
        return parent.features_intern

    @only_own_role
    async def match_roles(
        self, info: strawberry.Info, parent: strawberry.Parent["RoleData"]
    ) -> list[str]:
        """
        Get the roles this role should be matched with when using matcher.
        This resolver will only return information for the user's current role.
        """
        return parent.match_roles_intern

    @strawberry.field()
    async def count(
        self, info: strawberry.Info, parent: strawberry.Parent["RoleData"]
    ) -> int:
        """
        Count the number of registrations with that role, filtered by what we're allowed to read.
        This excludes pending registrations.
        """

        return await info.context.role_count_loader.load(parent.id)


@strawberry.type
class RegistrationName:
    """Represents a write-in name for a person."""

    name: str


@strawberry.type
class PersonData:
    """Represents a person in the system."""

    id: str
    first_name: str
    last_name: str
    email: str | None
    registration_id: str

    @strawberry.field()
    async def registration(
        self, info: strawberry.Info, parent: strawberry.Parent["PersonData"]
    ) -> "RegistrationData | None":
        """
        Get registration information for this person.
        We assume the authorization for PersonData has already been checked.
        """
        return await info.context.registration_loader.load(parent.registration_id)

    @strawberry.field()
    async def role(
        self, info: strawberry.Info, parent: strawberry.Parent["PersonData"]
    ) -> RoleData | None:
        """Get the proxy role or true role data for this person."""

        return await info.context.user_role_loader.load(parent.id)

    @strawberry.field()
    async def true_role(
        self, info: strawberry.Info, parent: strawberry.Parent["PersonData"]
    ) -> RoleData | None:
        """Get the true (non-proxy) role data for this person."""

        return await info.context.user_true_role_loader.load(parent.id)


@strawberry.type
class RegistrationData:
    """Represents a registration record."""

    id: str
    status: str
    data: JSON
    created_date: datetime.datetime
    modified_date: datetime.datetime

    @classmethod
    def from_model(cls, model: RegistrationModel) -> "RegistrationData":
        """
        Creates a new instance of RegistrationData from a given RegistrationModel.

        This method acts as a factory method that initializes a RegistrationData object
        using data derived from a RegistrationModel instance. It excludes specific fields
        from the model while constructing the RegistrationData object.

        Parameters:
        model (RegistrationModel): The RegistrationModel instance to convert to a new
        RegistrationData object.

        Returns:
        RegistrationData: A newly created instance of RegistrationData initialized using
        the provided model data.
        """
        return cls(
            **model.model_dump(
                exclude={"summary", "summary_concise", "next_steps", "hints", "role_id"}
            )
        )

    @strawberry.field()
    async def date(
        self, parent: strawberry.Parent["RegistrationData"]
    ) -> datetime.datetime:
        """Legacy date redirect."""
        return parent.created_date

    @strawberry.field()
    async def invitations(
        self, info: strawberry.Info, parent: strawberry.Parent["RegistrationData"]
    ) -> list["PendingInvitationData"]:
        """
        List all pending invitations originating from this registration.
        """

        invitations = await PendingInvitationRepository(info.context.token).list(
            PendingInvitationQueryModel(registration_id=parent.id)
        )
        return [
            PendingInvitationData(
                id=invitation.id,
                email=invitation.email,
                first_name=invitation.first_name,
                last_name=invitation.last_name,
                role=invitation.role,
                expiration=invitation.expiration,
                token=invitation.token,
            )
            for invitation in invitations
        ]

    @strawberry.field()
    async def assignments(
        self, info: strawberry.Info, parent: strawberry.Parent["RegistrationData"]
    ) -> list["AssignmentData"]:
        """
        List all assignments for this person, filtered by what we're allowed to read.
        """

        return await info.context.registration_assignment_loader.load(parent.id)

    @strawberry.field()
    async def activities(
        self, info: strawberry.Info, parent: strawberry.Parent["RegistrationData"]
    ) -> list["ActivityData"]:
        """
        List all activities for this person, filtered by what we're allowed to read.
        """

        return await info.context.registration_activities_loader.load(parent.id)

    @strawberry.field()
    async def groups(
        self, info: strawberry.Info, parent: strawberry.Parent["RegistrationData"]
    ) -> list["GroupData"]:
        """Get the groups this person is in."""
        return await info.context.registration_groups_loader.load(parent.id)

    @strawberry.field()
    async def role(
        self, info: strawberry.Info, parent: strawberry.Parent["RegistrationData"]
    ) -> RoleData | None:
        """
        Get this registration's true role. This does not consider any proxy roles.
        """
        return await info.context.registration_role_loader.load(parent.id)

    @strawberry.field()
    async def person(
        self, info: strawberry.Info, parent: strawberry.Parent["RegistrationData"]
    ) -> PersonData | None:
        """
        Get the person this registration belongs to if they exist.
        For pending registrations, this will return None.
        """

        if parent.status == "pending":
            return None

        return await info.context.registration_person_loader.load(parent.id)

    @strawberry.field()
    async def comments(
        self, info: strawberry.Info, parent: strawberry.Parent["RegistrationData"]
    ) -> list["CommentData"]:
        """
        Get the comments for this registration.
        """

        return await info.context.registration_comments_loader.load(parent.id)

    @strawberry.field()
    async def emails(
        self, info: strawberry.Info, parent: strawberry.Parent["RegistrationData"]
    ) -> list["EmailData"]:
        """
        Get emails involving this registration that the subject may read.
        """

        emails = await EmailRepository(info.context.token).list_for_registration(
            parent.id
        )
        return [EmailData.from_model(email) for email in emails]

    @strawberry.field()
    async def comment_count(
        self, info: strawberry.Info, parent: strawberry.Parent["RegistrationData"]
    ) -> int:
        """
        Get the number of comments on this registration that the subject may read.
        """

        return await info.context.registration_comment_count_loader.load(parent.id)

    @strawberry.field()
    async def email_count(
        self, info: strawberry.Info, parent: strawberry.Parent["RegistrationData"]
    ) -> int:
        """
        Get the number of emails involving this registration that the subject may read.
        """

        return await info.context.registration_email_count_loader.load(parent.id)

    @strawberry.field()
    async def is_comment_subscribed(
        self, info: strawberry.Info, parent: strawberry.Parent["RegistrationData"]
    ) -> bool:
        """
        Check if the current user is subscribed to comments on this registration.
        """

        own_id = await info.context.subject_id
        return await RegistrationRepository(info.context.token).has_subscriber(
            parent.id, own_id
        )

    @strawberry.field()
    async def tasks(
        self, info: strawberry.Info, parent: strawberry.Parent["RegistrationData"]
    ) -> list["ActivityTypeData"]:
        """
        Get the needed tasks for this registration.
        """

        return await info.context.registration_tasks_loader.load(parent.id)


RegistrationOrName = Annotated[
    Union[RegistrationData, RegistrationName], strawberry.union("RegistrationOrName")
]


@strawberry.type
class GroupData:
    """
    Represents a group of people.
    """

    id: str
    name: str
    registrations_open: bool

    @strawberry.field()
    async def leaders(
        self, info: strawberry.Info, parent: strawberry.Parent["GroupData"]
    ) -> list[RegistrationData]:
        """Get the leaders of this group."""

        leader_ids = await GroupRepository(info.context.token).leaders(parent.id)
        return [
            await info.context.registration_loader.load(leader_id)
            for leader_id in leader_ids
        ]

    @strawberry.field()
    async def members(
        self, info: strawberry.Info, parent: strawberry.Parent["GroupData"]
    ) -> list[RegistrationData]:
        """
        Get the members of this group.
        """

        member_ids = await GroupRepository(info.context.token).members(parent.id)
        return [
            await info.context.registration_loader.load(member_id)
            for member_id in member_ids
        ]


@strawberry.type
class CommentData:
    """
    Represents a comment on a registration.
    """

    id: str
    commenter_id: str | None
    registration_id: str
    content: str
    date: datetime.datetime

    @strawberry.field()
    async def commenter(
        self, info: strawberry.Info, parent: strawberry.Parent["CommentData"]
    ) -> PersonData | None:
        """
        Get the comment's author.
        Returns None for comments whose author was deleted.
        """

        if parent.commenter_id is None:
            return None

        comment = await CommentRepository(info.context.token).read(parent.id)
        return await info.context.person_loader.load(comment.commenter_id)

    @strawberry.field()
    async def registration(
        self, info: strawberry.Info, parent: strawberry.Parent["CommentData"]
    ) -> "RegistrationData":
        """
        Get the registration this comment belongs to.
        """
        return await info.context.registration_loader.load(parent.registration_id)


@strawberry.type
class EmailData:
    """
    Represents an email involving a registration.
    """

    id: str
    subject: str
    content: str | None
    sent_by: str | None
    sent_to: list[str]
    sent_date: datetime.datetime

    @classmethod
    def from_model(cls, model: EmailModel) -> "EmailData":
        """Create the GraphQL type from an EmailModel."""
        return cls(
            id=model.id,
            subject=model.subject,
            content=model.content,
            sent_by=model.sent_by,
            sent_to=model.sent_to,
            sent_date=model.sent_date,
        )


@strawberry.type
class AssignmentData:
    """
    Represents an assignment between two people.

    The related registrations are resolved on demand through the authorized
    registration dataloader. An assignment repository therefore only ever
    returns registration IDs, so a repository method that forgets its own
    authorization check cannot embed and disclose nested registrations.
    """

    id: str = None
    type: str = "default"
    parent_id: strawberry.Private[str]
    child_id: strawberry.Private[str]
    assigner_id: strawberry.Private[str]

    @classmethod
    def from_model(cls, model: AssignmentModel) -> "AssignmentData":
        """Create the GraphQL type from a flat AssignmentModel."""
        return cls(
            id=model.id,
            type=model.type,
            parent_id=model.parent_id,
            child_id=model.child_id,
            assigner_id=model.assigner_id,
        )

    @strawberry.field()
    async def parent(
        self, info: strawberry.Info, parent: strawberry.Parent["AssignmentData"]
    ) -> RegistrationData | None:
        """Resolve the parent registration, if the subject can read it."""
        return await info.context.registration_loader.load(parent.parent_id)

    @strawberry.field()
    async def child(
        self, info: strawberry.Info, parent: strawberry.Parent["AssignmentData"]
    ) -> RegistrationData | None:
        """Resolve the child registration, if the subject can read it."""
        return await info.context.registration_loader.load(parent.child_id)

    @strawberry.field()
    async def assigner(
        self, info: strawberry.Info, parent: strawberry.Parent["AssignmentData"]
    ) -> RegistrationData | None:
        """Resolve the assigner registration, if the subject can read it."""
        return await info.context.registration_loader.load(parent.assigner_id)


@strawberry.type
class PendingInvitationData:
    id: str
    email: str
    first_name: str
    last_name: str
    role: str
    expiration: datetime.datetime
    token: str


@strawberry.type
class ActivityTypeData:
    """Represents a type of activity."""

    id: str
    name: str
    category: str | None = None
    description: str
    fields: JSON
    required_role_ids: list[str]
    sort_order: int


@strawberry.type
class ActivityData:
    """Represents a specific activity instance."""

    id: str
    date: datetime.datetime
    notes: str | None = None
    data: JSON

    assigned_to_id: str
    assigned_by_id: str | None = None
    assigned_by_name: str | None = None

    activity_type_id: strawberry.Private[str]

    @strawberry.field()
    async def assigned_to(
        self, info: strawberry.Info, parent: strawberry.Parent["ActivityData"]
    ) -> RegistrationData:
        return await info.context.registration_loader.load(parent.assigned_to_id)

    @strawberry.field()
    async def assigned_by(
        self, info: strawberry.Info, parent: strawberry.Parent["ActivityData"]
    ) -> RegistrationOrName:
        if parent.assigned_by_id:
            return await info.context.registration_loader.load(parent.assigned_by_id)

        if parent.assigned_by_name:
            return RegistrationName(name=parent.assigned_by_name)

        raise ValueError("Assigned by name or id must exist.")

    @strawberry.field()
    async def type(
        self, info: strawberry.Info, parent: strawberry.Parent["ActivityData"]
    ) -> ActivityTypeData:
        return await info.context.activity_type_loader.load(parent.activity_type_id)
