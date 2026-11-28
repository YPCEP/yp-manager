import uuid

import pytest
from app.db.models import Registration, Role
from app.shared.db import DBCore
from sqlalchemy import delete, select


def assert_error_contains(response, text: str):
    """Assert that a GraphQL response failed with an error containing the given text."""
    assert response.errors is not None, f"Expected an error containing '{text}'."
    assert any(
        text in str(error) for error in response.errors
    ), f"Expected '{text}', got: {response.errors}"


async def create_role(session, role_id: str, **kwargs):
    """Insert a role directly, bypassing the API's role management checks."""
    role = Role(
        id=role_id,
        name=kwargs.pop("name", role_id),
        flags=[],
        can_read_ids=[],
        can_write_ids=[],
        features=[],
        **kwargs,
    )
    session.add(role)
    await session.commit()
    return role


@pytest.mark.asyncio
async def test_role_management_requires_role_config(no_features_schema):
    """Creating, writing, deleting, and merging roles all require the role_config feature."""

    create = """
        mutation($name: String!) {
          role {
            create(role: {name: $name})
          }
        }
    """
    assert_error_contains(
        await no_features_schema(create, {"name": str(uuid.uuid4())}), "Forbidden"
    )

    write = """
        mutation($id: String!) {
          role {
            write(role: {id: $id, name: "renamed"})
          }
        }
    """
    assert_error_contains(
        await no_features_schema(write, {"id": "missing"}), "Forbidden"
    )

    remove = """
        mutation($id: String!) {
          role {
            delete(role: {id: $id})
          }
        }
    """
    assert_error_contains(
        await no_features_schema(remove, {"id": "missing"}), "Forbidden"
    )

    merge = """
        mutation($source: String!, $target: String!) {
          role {
            merge(sourceId: $source, targetId: $target)
          }
        }
    """
    assert_error_contains(
        await no_features_schema(merge, {"source": "a", "target": "b"}), "Forbidden"
    )


@pytest.mark.asyncio
async def test_role_config_can_create_and_manage_role(role_config_schema):
    """The role_config feature allows creating, editing, reading, and deleting roles."""

    name = str(uuid.uuid4())
    renamed = str(uuid.uuid4())

    create = """
        mutation($name: String!) {
          role {
            create(role: {name: $name})
          }
        }
    """
    response = await role_config_schema(create, {"name": name})
    assert response.errors is None, response.errors
    role_id = response.data["role"]["create"]
    assert role_id

    write = """
        mutation($id: String!, $name: String!) {
          role {
            write(role: {id: $id, name: $name, features: ["a", "b"], flags: ["c"]})
          }
        }
    """
    response = await role_config_schema(write, {"id": role_id, "name": renamed})
    assert response.errors is None, response.errors
    assert response.data["role"]["write"] is True

    # Read the fields back, which requires the role_config feature.
    read = """
        query {
          roles {
            id
            name
            features
            flags
          }
        }
    """
    response = await role_config_schema(read)
    assert response.errors is None, response.errors
    roles = {role["id"]: role for role in response.data["roles"]}
    assert roles[role_id]["name"] == renamed
    assert roles[role_id]["features"] == ["a", "b"]
    assert roles[role_id]["flags"] == ["c"]

    remove = """
        mutation($id: String!) {
          role {
            delete(role: {id: $id})
          }
        }
    """
    response = await role_config_schema(remove, {"id": role_id})
    assert response.errors is None, response.errors
    assert response.data["role"]["delete"] is True


@pytest.mark.asyncio
async def test_locked_role_cannot_be_changed(role_config_schema):
    """Locked roles reject writes and deletes."""

    role_id = f"locked_{uuid.uuid4().hex[:8]}"

    async with DBCore().session() as session:
        await create_role(session, role_id, locked=True)

    try:
        write = """
            mutation($id: String!) {
              role {
                write(role: {id: $id, name: "renamed"})
              }
            }
        """
        assert_error_contains(
            await role_config_schema(write, {"id": role_id}), "locked"
        )

        remove = """
            mutation($id: String!) {
              role {
                delete(role: {id: $id})
              }
            }
        """
        assert_error_contains(
            await role_config_schema(remove, {"id": role_id}), "cannot be deleted"
        )
    finally:
        async with DBCore().session() as session:
            await session.execute(delete(Role).where(Role.id == role_id))
            await session.commit()


@pytest.mark.asyncio
async def test_protected_role_cannot_be_deleted(role_config_schema):
    """Protected roles can be edited but never deleted."""

    role_id = f"protected_{uuid.uuid4().hex[:8]}"

    async with DBCore().session() as session:
        await create_role(session, role_id, protected=True)

    try:
        remove = """
            mutation($id: String!) {
              role {
                delete(role: {id: $id})
              }
            }
        """
        assert_error_contains(
            await role_config_schema(remove, {"id": role_id}), "cannot be deleted"
        )
    finally:
        async with DBCore().session() as session:
            await session.execute(delete(Role).where(Role.id == role_id))
            await session.commit()


@pytest.mark.asyncio
async def test_role_in_use_cannot_be_deleted(role_config_schema):
    """A role with registrations cannot be deleted until they are migrated."""

    role_id = f"in_use_{uuid.uuid4().hex[:8]}"
    registration_id = f"in_use_reg_{uuid.uuid4().hex[:8]}"

    async with DBCore().session() as session:
        await create_role(session, role_id)
        session.add(Registration(id=registration_id, status="active", role_id=role_id))
        await session.commit()

    try:
        remove = """
            mutation($id: String!) {
              role {
                delete(role: {id: $id})
              }
            }
        """
        assert_error_contains(
            await role_config_schema(remove, {"id": role_id}), "in use"
        )
    finally:
        async with DBCore().session() as session:
            await session.execute(
                delete(Registration).where(Registration.id == registration_id)
            )
            await session.execute(delete(Role).where(Role.id == role_id))
            await session.commit()


@pytest.mark.asyncio
async def test_merge_moves_registrations(role_config_schema):
    """Merging a role moves its registrations to the target role."""

    source_id = f"merge_src_{uuid.uuid4().hex[:8]}"
    target_id = f"merge_dst_{uuid.uuid4().hex[:8]}"
    registration_id = f"merge_reg_{uuid.uuid4().hex[:8]}"

    async with DBCore().session() as session:
        await create_role(session, source_id)
        await create_role(session, target_id)
        session.add(
            Registration(id=registration_id, status="active", role_id=source_id)
        )
        await session.commit()

    try:
        merge = """
            mutation($source: String!, $target: String!) {
              role {
                merge(sourceId: $source, targetId: $target)
              }
            }
        """
        response = await role_config_schema(
            merge, {"source": source_id, "target": target_id}
        )
        assert response.errors is None, response.errors
        assert response.data["role"]["merge"] is True

        async with DBCore().session() as session:
            registration = await session.scalar(
                select(Registration).where(Registration.id == registration_id)
            )
            assert registration.role_id == target_id

        # The source role can now be deleted.
        remove = """
            mutation($id: String!) {
              role {
                delete(role: {id: $id})
              }
            }
        """
        response = await role_config_schema(remove, {"id": source_id})
        assert response.errors is None, response.errors
        assert response.data["role"]["delete"] is True
    finally:
        async with DBCore().session() as session:
            await session.execute(
                delete(Registration).where(Registration.id == registration_id)
            )
            await session.execute(
                delete(Role).where(Role.id.in_([source_id, target_id]))
            )
            await session.commit()


@pytest.mark.asyncio
async def test_cannot_change_own_role(role_config_schema, tester):
    """A user cannot change the role of their own registration."""

    write = """
        mutation($id: String!, $role: String!) {
          registration {
            write(registration: {id: $id, role: $role})
          }
        }
    """
    response = await role_config_schema(
        write, {"id": tester.registration_id, "role": f"missing_{uuid.uuid4().hex[:8]}"}
    )
    assert_error_contains(response, "own role")
