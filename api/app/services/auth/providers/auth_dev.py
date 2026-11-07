from app.config import Environment, settings
from fastapi import HTTPException


def auth_dev(token: str) -> str:
    # Double check environment, just in case.
    if settings.environment != Environment.DEVELOPMENT:
        raise RuntimeError("Dev auth attempted in production! Will not continue.")

    if not settings.dev_uid or not settings.dev_auth_token:
        raise RuntimeError(
            "Dev UID and token are not defined. Dev auth cannot continue."
        )

    if token != settings.dev_auth_token:
        raise HTTPException(status_code=401, detail="Unauthorized")

    return settings.dev_uid
