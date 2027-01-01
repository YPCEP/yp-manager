from collections import defaultdict

from app.db.data_utils import DataUtils
from app.db.repositories.activity import (
    ActivityQueryModel,
    ActivityRepository,
    ActivityTypeRepository,
)
from app.db.repositories.assignment import AssignmentRepository
from app.db.repositories.comment import CommentQueryModel, CommentRepository
from app.db.repositories.email import EmailRepository
from app.db.repositories.group import GroupRepository
from app.db.repositories.registration import (
    RegistrationRepository,
)
from app.db.repositories.role import RoleRepository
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


class DataLoaders(DataUtils):

    def __init__(self, token: str):
        super().__init__(token)
        self.token = token

    async def load_person(self, keys: list[str]) -> list["PersonData"]:
        """
        Dataloader for users.
        Keys should be a list of user IDs.
        """

        people = await UserRepository(token=self.token).multi_read(keys)
        return [PersonData(**person.model_dump()) for person in people]

    async def load_registration_person(self, keys: list[str]) -> list["PersonData"]:
        """
        Dataloader for users, gathered from their registration IDs.
        Keys should be a list of registrations IDs.
        """

        people = await UserRepository(token=self.token).multi_read_from_registration(
            keys
        )
        return [PersonData(**person.model_dump()) for person in people]

    async def load_registrations(
        self,
        keys: list[str],
    ) -> list["RegistrationData | None"]:
        """
        Dataloader for user registrations.
        Keys should be a list of registration IDs.
        """

        registrations = await RegistrationRepository(self.token).multi_read(keys)
        return [
            RegistrationData.from_model(reg) if reg else None for reg in registrations
        ]

    async def load_activity_types(self, keys: list[str]) -> list["ActivityTypeData"]:
        """
        Dataloader for activity types.
        Keys should be a list of activity type IDs.
        """

        activity_types = await ActivityTypeRepository(token=self.token).multi_read(keys)
        return [
            ActivityTypeData(**activity_type.model_dump())
            for activity_type in activity_types
        ]

    async def load_registration_assignments(
        self,
        keys: list[str],
    ) -> list[list["AssignmentData | None"]]:
        """
        Dataloader for loading assignments for multiple users at once.
        Keys should be a list of registration IDs.
        """

        assignment_lists = await AssignmentRepository(
            token=self.token
        ).list_by_registrations(keys)

        # Convert to nested lists of assignment data.
        return [
            [AssignmentData.from_model(assignment) for assignment in assignment_list]
            for assignment_list in assignment_lists
        ]

    async def _load_user_roles(
        self, keys: list[str], apply_proxy: bool
    ) -> list["RoleData"]:
        """
        Shared loader for user roles.

        Keys should be a list of user IDs. When `apply_proxy` is set,
        a user's proxy role overrides their true role.
        """

        people = await UserRepository(token=self.token).multi_read(keys)

        registration_ids = [person.registration_id for person in people]
        registrations = await RegistrationRepository(token=self.token).multi_read(
            registration_ids
        )

        role_ids = []
        for person, registration in zip(people, registrations):
            if apply_proxy and person.proxy_role_id:
                # Proxy role overrides ID.
                role_ids.append(person.proxy_role_id)
                continue

            role_ids.append(registration.role_id)

        roles = await RoleRepository(token=self.token).multi_read(role_ids)
        return [RoleData(**role.model_dump(by_alias=True)) for role in roles]

    async def load_user_roles(self, keys: list[str]) -> list["RoleData"]:
        """
        Dataloader for user roles, proxy role applied.
        Keys should be a list of user IDs.
        """
        return await self._load_user_roles(keys, apply_proxy=True)

    async def load_true_user_roles(self, keys: list[str]) -> list["RoleData"]:
        """
        Dataloader for true (non-proxy) user roles.
        Keys should be a list of user IDs.
        """
        return await self._load_user_roles(keys, apply_proxy=False)

    async def load_registration_roles(self, keys: list[str]) -> list["RoleData"]:
        """
        Dataloader for registration roles.
        Keys should be a list of registration IDs.
        """

        registrations = await RegistrationRepository(token=self.token).multi_read(keys)

        role_ids = [
            (registration.role_id if registration else None)
            for registration in registrations
        ]
        roles = await RoleRepository(token=self.token).multi_read(role_ids)
        return [
            (RoleData(**role.model_dump(by_alias=True)) if role else None)
            for role in roles
        ]

    async def load_role_counts(self, keys: list[str]) -> list[int]:
        """
        Dataloader for roles user counts, filtered to what the current user can read.
        Keys should be a list of role IDs
        """

        return await RoleRepository(token=self.token).count(keys)

    async def load_registration_groups(self, keys: list[str]) -> list["GroupData"]:
        """
        Dataloader to load the group IDs for registrations.
        Keys should be a list of registration IDs.
        """

        group_lists = await GroupRepository(token=self.token).list_by_registrations(
            keys
        )

        # Convert nested lists of group data.
        # Do this long form for readability.
        output = []
        for group_list in group_lists:
            groups = [GroupData(**group.model_dump()) for group in group_list]
            output.append(groups)

        return output

    async def load_registration_tasks(
        self, keys: list[str]
    ) -> list[list["ActivityTypeData"]]:
        """
        Dataloader for loading tasks for multiple registrations at once.
        Keys should be a list of registration IDs
        """

        activity_type_lists = await ActivityTypeRepository(
            token=self.token
        ).list_by_registrations(keys)

        # Convert nested lists of activity type data.
        # Do this long form for readability.
        output = []
        for type_list in activity_type_lists:
            types = [ActivityTypeData(**type_.model_dump()) for type_ in type_list]
            output.append(types)

        return output

    async def load_registration_activities(
        self, keys: list[str]
    ) -> list[list["ActivityData"]]:
        """
        Dataloader for loading activities for multiple registrations at once.
        Keys should be a list of registration IDs.
        """

        output = defaultdict(list)

        activities = await ActivityRepository(token=self.token).list(
            ActivityQueryModel(registration_ids=keys)
        )
        for activity in activities:
            data = ActivityData(**activity.model_dump(by_alias=True))

            if activity.assigned_to_id in keys:
                output[activity.assigned_to_id].append(data)

            # Avoid duplicates if assigned_to == assigned_by (unlikely but possible).
            if activity.assigned_by_id in keys:
                if activity.assigned_to_id != activity.assigned_by_id:
                    output[activity.assigned_by_id].append(data)

        return [output.get(key, []) for key in keys]

    async def load_registration_comments(
        self, keys: list[str]
    ) -> list[list["CommentData"]]:
        """
        Dataloader for loading comments for multiple registrations at once.
        Keys should be a list of registration IDs.
        """

        output = defaultdict(list)

        comments = await CommentRepository(token=self.token).list(
            CommentQueryModel(registration_ids=keys)
        )
        for comment in comments:
            data = CommentData(**comment.model_dump(by_alias=True))

            if comment.registration_id in keys:
                output[comment.registration_id].append(data)

        return [output.get(key, []) for key in keys]

    async def load_registration_comment_counts(self, keys: list[str]) -> list[int]:
        """
        Dataloader for comment counts for multiple registrations at once.
        Keys should be a list of registration IDs.
        """

        counts = await CommentRepository(token=self.token).count_by_registrations(keys)
        return [counts.get(key, 0) for key in keys]

    async def load_registration_email_counts(self, keys: list[str]) -> list[int]:
        """
        Dataloader for email counts for multiple registrations at once.
        Keys should be a list of registration IDs.
        """

        counts = await EmailRepository(token=self.token).count_by_registrations(keys)
        return [counts.get(key, 0) for key in keys]
