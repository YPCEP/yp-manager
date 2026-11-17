import pytest


@pytest.mark.asyncio
async def test_read_no_access(roles, no_access_schema):
    """
    Test listing registrations from a user that:
    * Is not a group leader
    * Does not have allgroups permission
    * Does not have full read access for any roles (can_read_ids)
    * Does not have direct assignments
    Basically, this should return nothing
    """

    for role_id in roles:
        # List registrations
        query = """
            query($role: String!) {
             registrations(roles: [$role]) {
              id
             }
            }
        """
        response = await no_access_schema(query, {"role": role_id})
        assert response.errors is None, f"Could not list {role_id} registrations"

        registrations = response.data.get("registrations", [])

        # In this case, we just get ourselves
        if role_id == "admin":  # Admin because it's our true role, not our proxy role
            assert len(registrations) == 1, "API request should have returned one item"

        # Otherwise, expect nobody
        else:
            assert (
                len(registrations) == 0
            ), "API request should have returned an empty list"


@pytest.mark.asyncio
async def test_read_direct_access(roles, direct_access_schema):
    """
    Test listing registrations from a user that:
    * Is not a group leader
    * Does not have allgroups permission
    * Does not have full read access for any roles (can_read_ids)
    * DOES HAVE a direct assignment to a user
    Basically, this should return a single user
    """

    # List registrations
    query = """
        query($role: String!) {
         registrations(roles: [$role]) {
            id
         }
        }
    """
    response = await direct_access_schema(query, {"role": "direct_user"})
    assert response.errors is None, "Could not list registrations"

    registrations = response.data.get("registrations", [])
    assert len(registrations) == 1, "API request should have returned one item"


@pytest.mark.asyncio
async def test_read_group_access(group_access_schema):
    """
    Test listing registrations from a user that:
    * IS a group leader
    * Does not have allgroups permission
    * Does not have full read access for any roles (can_read_ids)
    * Does not have direct assignments
    Basically, this should return a single user
    """

    # List registrations
    query = """
        query($role: String!) {
         registrations(roles: [$role]) {
          id
         }
        }
    """
    response = await group_access_schema(query, {"role": "group_member"})
    assert response.errors is None, "Could not list registrations"

    registrations = response.data.get("registrations", [])
    assert len(registrations) == 1, "API request should have returned an empty list"


@pytest.mark.asyncio
async def test_read_allgroups_access(roles, allgroups_access_schema):
    """
    Test listing registrations from a user that:
    * Is not a group leader
    * DOES HAVE allgroups permission
    * Does not have full read access for any roles (can_read_ids)
    * Does not have direct assignments
    Basically, this should return one or more users
    """

    # List registrations for ALL GROUPS
    query = """
        {
         registrations {
          id
         }
        }
    """
    response = await allgroups_access_schema(query, {})
    assert response.errors is None, "Could not list all registrations"

    registrations = response.data.get("registrations", [])
    assert len(registrations) > 0, "API request should have returned at least one item"


@pytest.mark.asyncio
async def test_read_only_role_can_read_but_not_write(read_only_group_schema):
    """
    Test that a role with can_read_ids but no can_write_ids can read registrations
    through a shared group, while write attempts are denied without raising.
    """

    query = """
        query($id: String!) {
          registration(id: $id) {
            id
            data
          }
        }
    """
    response = await read_only_group_schema(
        query, {"id": "read_only_target_registration"}
    )
    assert response.errors is None, f"Could not read registration: {response.errors}"
    assert response.data["registration"]["id"] == "read_only_target_registration"

    mutation = """
        mutation($id: String!, $data: JSON!) {
          registration {
            write(registration: {id: $id, data: $data})
          }
        }
    """
    response = await read_only_group_schema(
        mutation,
        {
            "id": "read_only_target_registration",
            "data": {"First Name": "Nope"},
        },
    )
    assert response.errors is None, f"Write should not raise: {response.errors}"
    assert response.data["registration"]["write"] is False

    response = await read_only_group_schema(
        query, {"id": "read_only_target_registration"}
    )
    data = response.data["registration"]["data"] or {}
    assert (
        data.get("First Name") != "Nope"
    ), "Read-only role should not have written data"


@pytest.mark.asyncio
async def test_own_registration_is_accessible_without_role_access(
    no_features_schema, tester
):
    """
    Test that a user can always read their own registration, even when their role has no
    readable roles, writable roles, or features.
    """

    query = """
        query($id: String!) {
          registration(id: $id) {
            id
          }
        }
    """
    response = await no_features_schema(query, {"id": tester.registration_id})
    assert (
        response.errors is None
    ), f"Could not read own registration: {response.errors}"
    assert response.data["registration"]["id"] == tester.registration_id


@pytest.mark.asyncio
async def test_read_direct_assignment_by_id(direct_access_schema):
    """
    Test that a direct assignment grants read access by ID and does not leak other
    registrations.
    """

    query = """
        query($id: String!) {
          registration(id: $id) {
            id
          }
        }
    """
    response = await direct_access_schema(query, {"id": "direct_registration"})
    assert (
        response.errors is None
    ), f"Could not read assigned registration: {response.errors}"
    assert response.data["registration"]["id"] == "direct_registration"

    response = await direct_access_schema(query, {"id": "unrelated_registration"})
    assert response.errors is None, f"Read should not raise: {response.errors}"
    assert (
        response.data["registration"] is None
    ), "Unrelated registrations should not be readable"


@pytest.mark.asyncio
async def test_only_assigned_filters_to_current_user(direct_access_schema):
    """
    Test that the assigned-only filter returns only registrations directly assigned to the
    current user. It must exclude the user's own registration, even though that registration
    is the parent of the assignment, and any unrelated registrations.
    """

    query = """
        {
         registrations(onlyAssigned: true) {
          id
         }
        }
    """
    response = await direct_access_schema(query, {})
    assert response.errors is None, "Could not list assigned registrations"

    registrations = response.data.get("registrations", [])
    ids = {registration["id"] for registration in registrations}

    assert (
        "direct_registration" in ids
    ), "Directly assigned registration should be listed"
    assert (
        "tester_registration" not in ids
    ), "The user's own registration should not be listed"
    assert (
        "unrelated_registration" not in ids
    ), "Unrelated registrations should not be listed"


@pytest.mark.asyncio
async def test_group_leader_can_write_registration_data(group_access_schema):
    """
    Test that writable roles and group membership allow writing registration data.
    """

    mutation = """
        mutation($id: String!, $data: JSON!) {
          registration {
            write(registration: {id: $id, data: $data})
          }
        }
    """
    response = await group_access_schema(
        mutation,
        {
            "id": "group_member_registration",
            "data": {"First Name": "Leader Updated"},
        },
    )
    assert response.errors is None, f"Could not write registration: {response.errors}"
    assert response.data["registration"]["write"] is True
