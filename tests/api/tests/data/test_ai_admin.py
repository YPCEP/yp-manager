import pytest


@pytest.mark.asyncio
async def test_ai_admin_chats_requires_feature(client, no_features_schema):
    """
    Test that a role without adminpanel or chat_admin features cannot list or read
    other users' AI conversations.
    """

    response = client.get("/ai/admin/chats")
    assert response.status_code == 403, "Listing chats should require adminpanel"

    response = client.get("/ai/admin/chats/does-not-exist")
    assert response.status_code == 403, "Reading a chat should require adminpanel"


@pytest.mark.asyncio
async def test_ai_admin_chats_allows_admin(client, schema):
    """
    Test that the admin role can list chats and gets a not-found for a
    missing chat instead of an authorization error.
    """

    response = client.get("/ai/admin/chats")
    assert response.status_code == 200, "Admin should be able to list chats"
    assert isinstance(response.json(), list), "The chat listing should be a list"

    response = client.get("/ai/admin/chats/does-not-exist")
    assert response.status_code == 404, "A missing chat should return not found"
