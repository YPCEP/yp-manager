import uuid

import pytest


def assert_forbidden(response):
    """
    Assert that a GraphQL response failed with a Forbidden error.
    """
    assert response.errors is not None, "Expected the request to be forbidden."
    assert any(
        "Forbidden" in str(error) for error in response.errors
    ), f"Expected a Forbidden error, got: {response.errors}"


@pytest.mark.asyncio
async def test_group_management_requires_group_config(no_access_schema):
    """
    Test that creating, writing, and deleting groups all require the group_config feature.
    """

    create = """
        mutation($name: String!) {
          group {
            create(group: {name: $name})
          }
        }
    """
    assert_forbidden(await no_access_schema(create, {"name": "feature_test_group"}))

    write = """
        mutation($id: String!, $name: String!) {
          group {
            write(group: {id: $id, name: $name})
          }
        }
    """
    assert_forbidden(
        await no_access_schema(write, {"id": "missing", "name": "renamed"})
    )

    delete = """
        mutation($id: String!) {
          group {
            delete(group: {id: $id})
          }
        }
    """
    assert_forbidden(await no_access_schema(delete, {"id": "missing"}))


@pytest.mark.asyncio
async def test_group_config_feature_allows_group_management(group_config_schema):
    """
    Test that the group_config feature grants group creation, writing, and deletion.
    """

    create = """
        mutation($name: String!) {
          group {
            create(group: {name: $name})
          }
        }
    """
    response = await group_config_schema(create, {"name": str(uuid.uuid4())})
    assert response.errors is None, f"Could not create group: {response.errors}"
    group_id = response.data["group"]["create"]
    assert group_id, "The group was not created"

    write = """
        mutation($id: String!, $name: String!) {
          group {
            write(group: {id: $id, name: $name})
          }
        }
    """
    response = await group_config_schema(
        write, {"id": group_id, "name": "feature_test_group_renamed"}
    )
    assert response.errors is None, f"Could not write group: {response.errors}"
    assert response.data["group"]["write"] is True

    delete = """
        mutation($id: String!) {
          group {
            delete(group: {id: $id})
          }
        }
    """
    response = await group_config_schema(delete, {"id": group_id})
    assert response.errors is None, f"Could not delete group: {response.errors}"
    assert response.data["group"]["delete"] is True


@pytest.mark.asyncio
async def test_activity_management_requires_feature(no_features_schema):
    """
    Test that creating and deleting activity types require the activity_management feature.
    """

    create = """
        mutation($name: String!, $description: String!) {
          activityType {
            create(activityType: {name: $name, description: $description})
          }
        }
    """
    assert_forbidden(
        await no_features_schema(
            create,
            {
                "name": "Test Type",
                "description": "Test description",
            },
        )
    )

    delete = """
        mutation {
          activityType {
            delete(activityType: {id: "missing"})
          }
        }
    """
    assert_forbidden(await no_features_schema(delete))


@pytest.mark.asyncio
async def test_assignment_management_requires_feature(no_features_schema):
    """
    Test that creating and deleting assignments require the assignment_management feature.
    """

    create = """
        mutation($parentId: String!, $childId: String!) {
          assignment {
            create(assignment: {parentId: $parentId, childId: $childId})
          }
        }
    """
    assert_forbidden(
        await no_features_schema(
            create, {"parentId": "missing-parent", "childId": "missing-child"}
        )
    )

    delete = """
        mutation {
          assignment {
            delete(assignment: {id: "missing"})
          }
        }
    """
    assert_forbidden(await no_features_schema(delete))


@pytest.mark.asyncio
async def test_changing_registration_group_requires_allgroups(group_access_schema):
    """
    Test that changing a registration's group requires the allgroups feature, even when
    the subject can write the registration.
    """

    mutation = """
        mutation($id: String!) {
          registration {
            write(registration: {id: $id, group: "some-group"})
          }
        }
    """
    assert_forbidden(
        await group_access_schema(mutation, {"id": "group_member_registration"})
    )
