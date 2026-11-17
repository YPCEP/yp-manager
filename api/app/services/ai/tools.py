import logging

from app.config import Environment, settings
from app.db.data_utils import DataUtils
from app.db.repositories.file import (
    FileContentsModel,
    FileModel,
    FileQueryModel,
    FileRepository,
)
from app.db.repositories.kb import KBContentQueryModel, KnowledgeBaseRepository
from app.db.repositories.preferences import PreferencesRepository
from app.db.repositories.registration import RegistrationRepository
from app.db.repositories.task import TaskModel
from app.exceptions import AppException
from app.gql.contexts import DataLoaderContext
from app.gql.schemas import schema
from app.services.ai.task import AITaskService
from app.shared.ai import AICore, get_ai_core
from starlette.exceptions import HTTPException

logger = logging.getLogger(__name__)

PUBLIC_TOOLS = set()


def public_tool(func):
    PUBLIC_TOOLS.add(func.__name__)
    return func


def _dev_log(*args, **kwargs):
    if not settings.environment == Environment.DEVELOPMENT:
        return

    logger.debug(*args, **kwargs)


async def _gql_query(ctx, query: str, variables: dict | None = None):
    """
    Run a graphql query using an authenticated context
    """
    gql_context = DataLoaderContext(token=ctx.deps.token)
    result = await schema.execute(
        query, variable_values=variables, context_value=gql_context
    )
    if result.errors:
        # Preserve HTTP and domain errors so tool error handling can report them.
        for error in result.errors:
            original = getattr(error, "original_error", None)
            if isinstance(original, (HTTPException, AppException)):
                raise original
        raise ValueError(result.errors)
    return result


async def search_user_guide(query: str):
    """
    Search the user guide semantically, given a query.
    """
    _dev_log(f"Guide search: {query}")

    # Create an embedding for the query.
    query_embedding = await get_ai_core().create_embedding(query)

    # Search the knowledge base for top matching documents.
    repo = KnowledgeBaseRepository()
    output = await repo.list(KBContentQueryModel(embedding=query_embedding, limit=5))

    for item in output:
        _dev_log(f"Retrieved {item['title']}")

    return output


async def search_files(ctx, query: str, limit: int = 5) -> list[FileContentsModel]:
    """
    Search the registration uploaded files semantically, given a query.
    This is limited to 5 results by default, but can be set to a maximum of 10.
    """

    _dev_log(f"Files search: {query}")

    if limit > 10:
        limit = 10

    embeddings = await AICore().create_embedding(query)

    repo = FileRepository(ctx.deps.token)
    files = await repo.list(
        FileQueryModel(
            embeddings=embeddings,
            only_with_embeddings=True,
            only_with_contents=True,
            limit=limit,
        )
    )

    # Strip out embeddings.
    return [FileContentsModel(**file.model_dump()) for file in files]


async def list_tasks(ctx) -> list[TaskModel]:
    """
    Get the list of the user's tasks.
    """
    _dev_log("Listing tasks...")

    tasks = await AITaskService(ctx.deps.token).get_tasks()
    return [TaskModel.model_validate(task, from_attributes=True) for task in tasks]


async def get_task(ctx, task_id: str) -> TaskModel | None:
    """
    Get a user task by ID.
    Returns None if the task does not exist.
    """
    _dev_log(f"Reading task {task_id}")

    task = await AITaskService(ctx.deps.token).get_task(task_id)
    return TaskModel.model_validate(task, from_attributes=True)


async def get_user_data(ctx) -> dict:
    """
    Get all the current user's data. You should always call this if you need to know about the current user.
    """

    user_id = await DataUtils(ctx.deps.token).subject_id
    if user_id:
        repo = PreferencesRepository(ctx.deps.token)
        preferences = await repo.read_own()
        if not preferences.allow_ai:
            return {
                "error": "AI data processing is disabled for this registration, so you are not allowed to use it."
            }

    query = """
        {
          person {
            id
            firstName
            lastName
            registration {
              id
              data
              date
              role {
               id
               name
              }
            }
          }
        }
    """
    result = await _gql_query(ctx, query, {})

    person = result.data.get("person", {})
    return person


async def list_groups(ctx) -> list[dict]:
    """
    Get information from all accessible groups/regions in the system.
    The registration IDs of leaders are returned, which can be used later if their data is needed.
    """

    query = """
        query {
            groups {
                id
                name
                leaders {
                    id
                }
            }
        }
    """

    _dev_log(f"List groups too called.")

    result = await _gql_query(ctx, query)
    groups = result.data.get("groups", [])

    return groups


async def list_registrations(
    ctx,
    roles: list[str] | None = None,
    status: str | None = None,
    group: str | None = None,
    search_term: str | None = None,
    only_assigned: bool = False,
    unassigned: bool = False,
    only_with_files: bool = False,
    limit: int = 0,
    start: int = 0,
) -> dict:
    """
    List registrations. Use this to search for registrations based on various filters.
    `only_assigned` limits to registrations with assignments (paired participants).
    `unassigned` limits to registrations without assignments.
    """

    query = """
        query(
            $roles: [String!], 
            $status: String, 
            $group: String,
            $searchTerm: String,
            $onlyAssigned: Boolean, 
            $unassigned: Boolean, 
            $onlyWithFiles: Boolean, 
            $limit: Int, 
            $start: Int
        ) {
          registrations(
              roles: $roles, status: 
              $status, group: $group, 
              searchTerm: $searchTerm, 
              onlyAssigned: $onlyAssigned, 
              unassigned: $unassigned, 
              onlyWithFiles: $onlyWithFiles, 
              allowsAi: true,
              limit: $limit, 
              start: $start
          ) {
            id
            data
            date
            status
            role {
              name
            }
            assignments { 
                id 
                parent { id } 
                child { id }
            }
          }
        }
    """
    variables = {
        "roles": roles,
        "status": status,
        "group": group,
        "searchTerm": search_term,
        "onlyAssigned": only_assigned,
        "unassigned": unassigned,
        "onlyWithFiles": only_with_files,
        "limit": limit,
        "start": start,
    }

    _dev_log(f"List registrations tool called: {variables}")

    result = await _gql_query(ctx, query, variables)
    registrations = result.data.get("registrations", [])

    return {
        "count": len(registrations),
        "registrations": registrations,
    }


async def get_registration(ctx, id: str) -> dict | None:
    """
    Get a single registration by ID to view more details.
    """

    if not await RegistrationRepository(ctx.deps.token).allows_ai(id):
        return {
            "error": "AI data processing is disabled for this registration, so you are not allowed to use it."
        }

    query = """
        query($id: String!) {
          registration(id: $id) {
            id
            data
            date
            status
            role {
              name
            }
            groups {
              name
            }
            comments {
              commenter {id, firstName, lastName}
              content
            }
            activities { id type {id name category description fields} data}
            assignments {
              id
              parent {id}
              child {id}
            }
          }
        }
    """
    variables = {"id": id}

    _dev_log(f"Get registration tool called: {variables}")

    result = await _gql_query(ctx, query, variables)
    registration = result.data.get("registration")

    return registration


async def get_registration_files(ctx, id: str) -> list[FileContentsModel]:
    repo = FileRepository(ctx.deps.token)
    files = await repo.list(
        FileQueryModel(registration_ids=[id], only_with_contents=True)
    )

    # Strip out embeddings.
    return [FileContentsModel(**file.model_dump()) for file in files]
