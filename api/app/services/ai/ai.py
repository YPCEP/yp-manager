from app.gql.contexts import DataLoaderContext
from app.gql.schemas import schema


class AIService:
    """
    Base class for AI services.

    Holds the subject token and provides internal GraphQL access.
    """

    def __init__(self, token: str | None = None):
        self.token = token

    async def _gql_query(self, query: str, variables: dict):
        """
        Execute a GraphQL query an authenticated context.
        """
        gql_context = DataLoaderContext(token=self.token)
        result = await schema.execute(
            query, variable_values=variables, context_value=gql_context
        )
        if result.errors:
            raise ValueError(result.errors)
        return result
