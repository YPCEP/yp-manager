import importlib.util

import strawberry
from app.config import Environment, settings
from app.exceptions import AppException
from app.gql.mutations import (
    ActivityMutation,
    ActivityTypeMutation,
    AssignmentMutation,
    CommentMutation,
    GroupMutation,
    InvitationMutation,
    PersonMutation,
    RegistrationMutation,
    RoleMutation,
)
from app.gql.queries import (
    activity_list_resolver,
    activity_resolver,
    activity_types_resolver,
    assignment_list_resolver,
    assignment_resolver,
    comment_list_resolver,
    group_list_resolver,
    group_resolver,
    person_resolver,
    registration_list_resolver,
    registration_resolver,
    roles_resolver,
)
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
from app.shared.analytics import posthog_client
from graphql import GraphQLError, ValidationRule
from strawberry.extensions import AddValidationRules, SchemaExtension


@strawberry.type
class Query:
    person: PersonData | None = strawberry.field(resolver=person_resolver)
    registration: RegistrationData | None = strawberry.field(
        resolver=registration_resolver
    )
    assignment: AssignmentData | None = strawberry.field(resolver=assignment_resolver)
    activity: ActivityData | None = strawberry.field(resolver=activity_resolver)
    group: GroupData | None = strawberry.field(resolver=group_resolver)

    # Lists
    roles: list[RoleData] = strawberry.field(resolver=roles_resolver)
    registrations: list[RegistrationData] = strawberry.field(
        resolver=registration_list_resolver
    )
    assignments: list[AssignmentData] = strawberry.field(
        resolver=assignment_list_resolver
    )
    activities: list[ActivityData] = strawberry.field(resolver=activity_list_resolver)
    activity_types: list[ActivityTypeData] = strawberry.field(
        resolver=activity_types_resolver
    )
    groups: list[GroupData] = strawberry.field(resolver=group_list_resolver)
    comments: list[CommentData] = strawberry.field(resolver=comment_list_resolver)

    # Utility
    @strawberry.field()
    async def is_authed(self, info: strawberry.Info) -> bool:
        return info.context.token is not None


@strawberry.type
class Mutation:
    @strawberry.field()
    async def person(self) -> PersonMutation:
        return PersonMutation()

    @strawberry.field()
    async def registration(self) -> RegistrationMutation:
        return RegistrationMutation()

    @strawberry.field()
    async def group(self) -> GroupMutation:
        return GroupMutation()

    @strawberry.field()
    async def comment(self) -> CommentMutation:
        return CommentMutation()

    @strawberry.field()
    async def assignment(self) -> AssignmentMutation:
        return AssignmentMutation()

    @strawberry.field()
    async def activity(self) -> ActivityMutation:
        return ActivityMutation()

    @strawberry.field()
    async def activity_type(self) -> ActivityTypeMutation:
        return ActivityTypeMutation()

    @strawberry.field()
    async def invitation(self) -> InvitationMutation:
        return InvitationMutation()

    @strawberry.field()
    async def role(self) -> RoleMutation:
        return RoleMutation()


class MaskErrors(SchemaExtension):
    """
    Extension to hide Python errors from the GraphQL result.
    """

    def on_request_end(self):
        result = self.execution_context.result
        if result.errors:
            out_errors = []
            for error in result.errors:
                posthog_client.capture_exception(error.original_error)

                # Pass through errors that carry intentional user-facing messages.
                if isinstance(error.original_error, AppException):
                    out_errors.append(error)
                    continue

                # Don't mask in dev
                if settings.environment == Environment.DEVELOPMENT:
                    out_errors.append(error)
                    continue

                out_errors.append(GraphQLError("An unexpected error occurred."))
            result.errors = out_errors


class DisableIntrospection(ValidationRule):
    """
    Reject GraphQL introspection queries.

    The schema is not secret, but enumerating it eases reconnaissance, so it
    is turned off in production.
    """

    def enter_field(self, node, *_args) -> None:
        if node.name.value in {"__schema", "__type"}:
            self.report_error(GraphQLError("GraphQL introspection is disabled."))


extensions: list = [MaskErrors]

if settings.environment == Environment.PRODUCTION:
    extensions.append(AddValidationRules([DisableIntrospection]))

if importlib.util.find_spec("pyinstrument"):
    from strawberry.extensions import pyinstrument

    extensions.append(pyinstrument.PyInstrument())

schema = strawberry.Schema(query=Query, mutation=Mutation, extensions=extensions)
