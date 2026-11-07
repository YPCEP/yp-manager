"""
Domain exceptions for the data layer.

Repositories and utilities raise these instead of HTTP errors, so the
data layer stays independent of the web framework. FastAPI and GraphQL
layers translate them into the appropriate responses.
"""


class AppException(Exception):
    """
    Base class for domain exceptions that map to an HTTP response.
    """

    status_code: int
    detail: str

    def __init__(self, detail: str):
        super().__init__(detail)
        self.detail = detail


class UnauthorizedError(AppException):
    """The request has no valid authentication."""

    status_code = 401


class ForbiddenError(AppException):
    """The authenticated subject lacks permission for the action."""

    status_code = 403


class NotFoundError(AppException):
    """The requested resource does not exist or is not visible."""

    status_code = 404


class ConflictError(AppException):
    """The request conflicts with existing state."""

    status_code = 409


class BadRequestError(AppException):
    """The request data is invalid."""

    status_code = 422
