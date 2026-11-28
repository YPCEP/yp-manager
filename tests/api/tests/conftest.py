import uuid

import pytest_asyncio
from app.config import settings
from app.db.models import (
    Assignment,
    Group,
    GroupLeaderLink,
    GroupMemberLink,
    Registration,
    RegistrationHistory,
    Role,
    User,
)
from app.gql.contexts import GraphQLContextMixin
from app.gql.schemas import schema as gql_schema
from app.main import app
from app.shared.db import DBCore
from fastapi import Request
from fastapi.testclient import TestClient
from sqlalchemy import delete, select

AUTH_TOKEN = settings.dev_auth_token
DEV_ID = "tester"  # User ID of the dev account
DEV_REGISTRATION_ID = "tester_registration"

if not AUTH_TOKEN:
    raise ValueError("DEV_AUTH_TOKEN is not supplied. Tests cannot proceed.")


class TestContext(GraphQLContextMixin):
    """
    Wrapper around DataLoaderContext that makes a mock Request() object with token in a cookie
    """

    def __init__(self, token: str):
        mock_request = Request({"type": "http", "headers": []})
        mock_request.cookies.update({"token": token})

        super().__init__(mock_request)


@pytest_asyncio.fixture(name="tester")
async def tester_fixture():
    """
    Get PersonData of the tester account
    """

    async with DBCore().session() as session:
        stmt = select(User).where(User.id == DEV_ID)
        user = await session.scalar(stmt)
        assert user is not None, "Could not get tester account"

        yield user


@pytest_asyncio.fixture(name="client")
async def client_fixture():
    """
    Fixture for getting a fastapi TestClient that's already authenticated.
    """
    client = TestClient(app)

    response = client.get(
        f"/auth/callback/dev", params={"token": AUTH_TOKEN}, follow_redirects=False
    )
    assert response.status_code in [200, 303], "Could not auth"

    client.cookies = response.cookies

    yield client


@pytest_asyncio.fixture(name="schema")
async def schema_fixture(client):
    context = TestContext(token=client.cookies.get("token"))

    async def execute(query: str, variable_values: dict | None = None):
        if not variable_values:
            variable_values = {}
        return await gql_schema.execute(
            query, variable_values=variable_values, context_value=context
        )

    # Become admin by default
    mutation = """
        mutation {
          person {
            proxy(role: "admin")
          }
        }
    """
    response = await execute(mutation)
    assert response.errors is None, f"Could not set proxy: {response.errors}"

    yield execute


async def proxy(schema, role):
    """
    Utility to proxy into a certain role. This should be called from within a fixture.
    """
    mutation = """
        mutation($role: String!) {
          person {
            proxy(role: $role)
          }
        }
    """
    response = await schema(mutation, variable_values={"role": role})
    assert response.errors is None, f"Could not set proxy: {response.errors}"


@pytest_asyncio.fixture(name="roles")
async def role_list_fixture():
    """
    Fixture that returns all the role ids in the database
    If you use this with another fixture that changes roles, you should include this fixture first in the list
    """
    async with DBCore().session() as session:
        stmt = select(Role.id)
        roles = (await session.scalars(stmt)).fetchall()
        return roles


@pytest_asyncio.fixture(name="no_access_schema")
async def no_access_schema_fixture(schema):
    """
    Create a schema handle that:
    * Is not a group leader
    * Does not have allgroups permission
    * Does not have full read access for any roles (can_read_ids)
    * Does not have direct assignments
    """

    async with DBCore().session() as session:
        # Create temp role
        role = Role(
            id="no_access",
            name="No Access",
            flags=[],
            can_read_ids=[],
            can_write_ids=[],
            features=["managepanel", "activity_management", "assignment_management"],
        )
        role = await session.merge(role)
        await session.commit()

        # Proxy into role

        await proxy(schema, "no_access")

        yield schema

        # Clean up

        await proxy(schema, "admin")

        await session.delete(role)
        await session.commit()


@pytest_asyncio.fixture(name="direct_access_schema")
async def direct_access_schema_fixture(schema):
    """
    Create a schema handle that:
    * Is not a group leader
    * Does not have allgroups permission
    * Does not have full read access for any roles (can_read_ids)
    * DOES HAVE a direct assignment to a user
    """

    async with DBCore().session() as session:
        # Create temp role
        role = Role(
            id="direct_user",
            name="Directly Assigned User",
            flags=[],
            can_read_ids=[],
            can_write_ids=[],
            features=["managepanel", "activity_management", "assignment_management"],
        )
        role = await session.merge(role)
        await session.commit()

        # Create temp user
        registration = Registration(
            id="direct_registration",
            status="active",
            role_id="direct_user",  # Might as well use the new test role here
        )
        registration = await session.merge(registration)
        user = User(
            id="direct_user",
            email="direct@example.com",
            first_name="Direct Test User",
            last_name="",
            registration_id="direct_registration",
        )
        user = await session.merge(user)
        await session.commit()

        # Create an unrelated registration that the subject must not be able to read.
        unrelated_registration = Registration(
            id="unrelated_registration",
            status="active",
            role_id="direct_user",
        )
        unrelated_registration = await session.merge(unrelated_registration)
        await session.commit()

        # Create assignment
        assignment = Assignment(
            parent_id=DEV_REGISTRATION_ID,
            child_id="direct_registration",
            assigner_id=DEV_REGISTRATION_ID,  # Doesn't really matter
        )
        assignment = await session.merge(assignment)
        await session.commit()

        # Proxy into role

        await proxy(schema, "direct_user")

        yield schema

        # Clean up

        await proxy(schema, "admin")

        await session.delete(assignment)
        await session.delete(user)
        await session.delete(registration)
        await session.delete(unrelated_registration)
        await session.delete(role)
        await session.commit()


@pytest_asyncio.fixture(name="group_access_schema")
async def group_access_schema_fixture(schema, tester):
    """
    Create a schema handle that:
    * IS a group leader
    * Does not have allgroups permission
    * Does not have full read access for any roles (can_read_ids)
    * Does not have direct assignments
    """

    async with DBCore().session() as session:
        # Create temp roles
        member_role = Role(
            id="group_member",
            name="Group Member",
            flags=[],
            can_read_ids=[],
            can_write_ids=[],
            features=["managepanel", "activity_management", "assignment_management"],
        )
        member_role = await session.merge(member_role)

        leader_role = Role(
            id="group_leader",
            name="Group Leader",
            flags=[],
            can_read_ids=["group_member"],
            can_write_ids=["group_member"],
            features=["managepanel", "activity_management", "assignment_management"],
        )
        leader_role = await session.merge(leader_role)

        await session.commit()

        # Create temp user
        registration = Registration(
            id="group_member_registration",
            status="active",
            role_id="group_member",  # Might as well use the new test role here
        )
        registration = await session.merge(registration)
        user = User(
            id="group_member_user",
            email="member@example.com",
            first_name="group Test User",
            last_name="",
            registration_id="group_member_registration",
        )
        user = await session.merge(user)
        await session.commit()

        # Create group
        group = Group(id="test_group", name="Test Group")
        group = await session.merge(group)

        # Add group leadership and membership of test user, then membership of temp user
        group_leadership = GroupLeaderLink(
            leader_id=DEV_REGISTRATION_ID, group_id="test_group"
        )
        group_leadership = await session.merge(group_leadership)
        leader_group_membership = (
            GroupMemberLink(  # tester user needs to be in the group now
                member_id=DEV_REGISTRATION_ID, group_id="test_group"
            )
        )
        leader_group_membership = await session.merge(leader_group_membership)

        group_membership = GroupMemberLink(
            member_id="group_member_registration", group_id="test_group"
        )
        group_membership = await session.merge(group_membership)

        await session.commit()

        # Proxy into role

        await proxy(schema, "group_leader")

        yield schema

        # Clean up

        await proxy(schema, "admin")

        # Writing to the registration records history that references the test roles.
        # Delete that history before deleting the roles.
        await session.execute(
            delete(RegistrationHistory).where(
                RegistrationHistory.orig_id == "group_member_registration"
            )
        )

        await session.delete(group_leadership)
        await session.delete(leader_group_membership)
        await session.delete(group_membership)
        await session.delete(group)
        await session.delete(user)
        await session.delete(registration)
        await session.delete(leader_role)
        await session.delete(member_role)
        await session.commit()


@pytest_asyncio.fixture(name="allgroups_access_schema")
async def allgroups_access_schema_fixture(schema):
    """
    Create a schema handle that:
    * Is not a group leader
    * DOES HAVE allgroups permission
    * Does not have full read access for any roles (can_read_ids)
    * Does not have direct assignments
    """

    async with DBCore().session() as session:
        # Create temp role
        role = Role(
            id="allgroups_access",
            name="All Groups Access",
            flags=[],
            can_read_ids=[],
            can_write_ids=[],
            features=[
                "managepanel",
                "activity_management",
                "assignment_management",
                "allgroups",
            ],  # Note last one!
        )
        role = await session.merge(role)
        await session.commit()

        # Proxy into role

        await proxy(schema, "allgroups_access")

        yield schema

        # Clean up

        await proxy(schema, "admin")

        await session.delete(role)
        await session.commit()


@pytest_asyncio.fixture(name="group_config_schema")
async def group_config_schema_fixture(schema):
    """
    Create a schema handle for a role that can configure groups but has no data access.
    """

    async with DBCore().session() as session:
        role = Role(
            id="group_config_only",
            name="Group Config Only",
            flags=[],
            can_read_ids=[],
            can_write_ids=[],
            features=["group_config"],
        )
        role = await session.merge(role)
        await session.commit()

        await proxy(schema, "group_config_only")

        yield schema

        await proxy(schema, "admin")

        await session.delete(role)
        await session.commit()


@pytest_asyncio.fixture(name="role_config_schema")
async def role_config_schema_fixture(schema):
    """
    Create a schema handle for a role that can manage roles but has no data access.
    """

    async with DBCore().session() as session:
        role = Role(
            id="role_config_only",
            name="Role Config Only",
            flags=[],
            can_read_ids=[],
            can_write_ids=[],
            features=["role_config"],
        )
        role = await session.merge(role)
        await session.commit()

        await proxy(schema, "role_config_only")

        yield schema

        await proxy(schema, "admin")

        await session.delete(role)
        await session.commit()


@pytest_asyncio.fixture(name="no_features_schema")
async def no_features_schema_fixture(schema):
    """
    Create a schema handle for a role with no features and no readable/writable roles.
    """

    async with DBCore().session() as session:
        role = Role(
            id="no_features",
            name="No Features",
            flags=[],
            can_read_ids=[],
            can_write_ids=[],
            features=[],
        )
        role = await session.merge(role)
        await session.commit()

        await proxy(schema, "no_features")

        yield schema

        await proxy(schema, "admin")

        await session.delete(role)
        await session.commit()


@pytest_asyncio.fixture(name="read_only_group_schema")
async def read_only_group_schema_fixture(schema):
    """
    Create a schema handle for a role that can read another role's registrations through a
    shared group, but cannot write them because it has no writable roles.
    """

    async with DBCore().session() as session:
        # The role whose registrations will be read.
        target_role = Role(
            id="read_only_target",
            name="Read Only Target",
            flags=[],
            can_read_ids=[],
            can_write_ids=[],
            features=["managepanel"],
        )
        target_role = await session.merge(target_role)

        # The role that can read the target role, but can write nothing.
        subject_role = Role(
            id="read_only_subject",
            name="Read Only Subject",
            flags=[],
            can_read_ids=["read_only_target"],
            can_write_ids=[],
            features=["managepanel"],
        )
        subject_role = await session.merge(subject_role)
        await session.commit()

        registration = Registration(
            id="read_only_target_registration",
            status="active",
            role_id="read_only_target",
        )
        registration = await session.merge(registration)

        group = Group(id="read_only_group", name="Read Only Group")
        group = await session.merge(group)

        subject_membership = GroupMemberLink(
            member_id=DEV_REGISTRATION_ID, group_id="read_only_group"
        )
        subject_membership = await session.merge(subject_membership)

        target_membership = GroupMemberLink(
            member_id="read_only_target_registration", group_id="read_only_group"
        )
        target_membership = await session.merge(target_membership)
        await session.commit()

        await proxy(schema, "read_only_subject")

        yield schema

        await proxy(schema, "admin")

        await session.delete(subject_membership)
        await session.delete(target_membership)
        await session.delete(group)
        await session.delete(registration)
        await session.delete(subject_role)
        await session.delete(target_role)
        await session.commit()


@pytest_asyncio.fixture(name="group")
async def group_fixture(schema):
    """
    Fixture that creates a temporary group. This should be used in tests that need a group.
    """
    # Create a group with a distinct name
    group_name = str(uuid.uuid4())

    async with DBCore().session() as session:
        group = Group(name=group_name)

        group = await session.merge(group)
        await session.commit()

        yield group

        await session.delete(group)
        await session.commit()
