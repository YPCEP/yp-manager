from app.gql.dataloaders import DataLoaders
from fastapi import Request
from strawberry.dataloader import DataLoader
from strawberry.fastapi import BaseContext


class DataLoaderContext(BaseContext, DataLoaders):
    """
    Context class for data loaders.
    None of these check for authorization.
    """

    def __init__(self, token: str | None = None):
        BaseContext.__init__(self)
        DataLoaders.__init__(self, token)

        # Create mapping for all data loaders

        self.person_loader = DataLoader(load_fn=self.load_person)
        self.user_role_loader = DataLoader(load_fn=self.load_user_roles)
        self.user_true_role_loader = DataLoader(load_fn=self.load_true_user_roles)
        self.registration_role_loader = DataLoader(load_fn=self.load_registration_roles)
        self.registration_person_loader = DataLoader(
            load_fn=self.load_registration_person
        )
        self.registration_loader = DataLoader(load_fn=self.load_registrations)
        self.role_count_loader = DataLoader(load_fn=self.load_role_counts)
        self.registration_assignment_loader = DataLoader(
            load_fn=self.load_registration_assignments
        )
        self.registration_groups_loader = DataLoader(
            load_fn=self.load_registration_groups
        )
        self.registration_tasks_loader = DataLoader(
            load_fn=self.load_registration_tasks
        )
        self.registration_activities_loader = DataLoader(
            load_fn=self.load_registration_activities
        )
        self.activity_type_loader = DataLoader(load_fn=self.load_activity_types)
        self.registration_comments_loader = DataLoader(
            load_fn=self.load_registration_comments
        )
        self.registration_comment_count_loader = DataLoader(
            load_fn=self.load_registration_comment_counts
        )
        self.registration_email_count_loader = DataLoader(
            load_fn=self.load_registration_email_counts
        )


class GraphQLContextMixin(DataLoaderContext):
    """Main mixin context class."""

    def __init__(self, request: Request):
        if request is not None:
            token = request.cookies.get("token")
        else:
            raise RuntimeError(
                "No request or session id was provided in the GraphQL context."
            )

        DataLoaderContext.__init__(self, token=token)
