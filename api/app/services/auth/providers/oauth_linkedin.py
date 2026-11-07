from app.config import settings
from authlib.integrations.starlette_client import OAuth
from starlette.config import Config

client_data = {
    "LINKEDIN_CLIENT_ID": settings.linkedin_client_id,
    "LINKEDIN_CLIENT_SECRET": settings.linkedin_client_secret,
}

starlette_config = Config(environ=client_data)
oauth = OAuth(starlette_config)
oauth.register(
    name="linkedin",
    server_metadata_url="https://www.linkedin.com/oauth/.well-known/openid-configuration",
    client_kwargs={
        "scope": "openid email profile",
        "token_endpoint_auth_method": "client_secret_post",
    },
)
