import pytest


@pytest.mark.asyncio
async def test_group_modification(group, schema):
    # Make changes
    mutation = """
        mutation($id: String!) {
          group {
            write(
              group: {
                id: $id
                name: "new_name"
              }
            )
          }
        }
    """
    response = await schema(mutation, variable_values={"id": group.id})
    assert response.errors is None, f"Could not modify group: {response.errors}"

    # Check values
    query = """
        query($id: String!) {
            group(id: $id) {
               name
            }
        }
    """
    response = await schema(query, variable_values={"id": group.id})
    assert response.errors is None, f"Could not get group: {response.errors}"
    group_data = response.data["group"]

    new_group_name = group_data.get("name")
    assert new_group_name == "new_name", "Group wasn't renamed"
