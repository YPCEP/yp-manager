"""
Authentication flows for OAuth (Google, LinkedIn), email magic links,
and development logins.

Session design:
Sessions are stateless JWTs carrying the user ID, signed with HS256
using SESSION_KEY. They are delivered in an HttpOnly, SameSite=Strict,
Secure cookie and expire after SESSION_LIFETIME days.

Known limitations, accepted for this project's scale:
- There is no server-side session revocation. Logout deletes the
  cookie, but the token itself stays valid until expiry.
- OAuth and dev-login sessions are single-login, but magic-link tokens
  are only single-link: within their 10 minute expiry, the same link
  can be followed more than once.
- All providers trust the email address returned by the OAuth provider
  or embedded in the magic link; email verification is delegated to
  the provider.
"""

import re
from datetime import UTC, datetime, timedelta

import jwt
from app.config import settings
from app.db.data_utils import DataUtils
from app.db.repositories.registration import RegistrationRepository
from app.db.repositories.user import UserRepository
from app.exceptions import BadRequestError, NotFoundError, UnauthorizedError
from app.services.auth.providers import auth_dev, oauth_google, oauth_linkedin
from app.shared.email import EmailCore
from fastapi import status
from starlette.requests import Request
from starlette.responses import RedirectResponse

SESSION_KEY = settings.session_key
SESSION_LIFETIME = 7  # Days.
URL_ROOT = settings.url_root

# Whitespace is excluded so a value cannot smuggle extra mail header lines.
EMAIL_PATTERN = re.compile(r"[^@\s]+@[^@\s]+\.[^@\s]+")


class AuthenticationService(DataUtils, EmailCore):
    def __init__(self, token: str | None = None):
        DataUtils.__init__(self, token)
        EmailCore.__init__(self)

        self.token = token

    @staticmethod
    def _create_jwt(user_id: str) -> str:
        """
        Create a JWT with the user data.
        """
        exp = datetime.now(UTC) + timedelta(days=SESSION_LIFETIME)
        data = {"user_id": user_id, "exp": exp}
        token = jwt.encode(data, key=SESSION_KEY, algorithm="HS256")
        return token

    @staticmethod
    async def get_user_id(token: str) -> str:
        """
        Get a user ID from a JWT.
        """
        return await DataUtils(token).subject_id

    def _login_response(
        self, user_id: str, secure: bool = True, url: str = "/dashboard"
    ) -> RedirectResponse:
        """
        Create the dashboard redirect for a successful login, with the
        session JWT set as an HttpOnly cookie.
        :param user_id: The user to log in.
        :param secure: Whether to set the Secure cookie flag. Only dev logins disable it.
        :param url: The URL to redirect to (defaults to `/dashboard`).
        """
        token = self._create_jwt(user_id)
        response = RedirectResponse(url, status_code=status.HTTP_303_SEE_OTHER)
        response.set_cookie(
            key="token", value=token, httponly=True, samesite="strict", secure=secure
        )

        return response

    async def _upsert_user(
        self,
        provider: str,
        email: str,
        first_name: str | None = None,
        last_name: str | None = None,
        avatar_uri: str | None = None,
    ):
        """
        Inserts a new user into the database or updates an existing user's information if their email already exists.

        :param provider: The OAuth provider used for authentication (e.g., "google", "dev").
        :param email: The user's email address, which is used to check for existing users.
        :param first_name: The user's first name.
        :param last_name: The user's last name.
        :param avatar_uri: Optional profile picture/avatar URI.
        :returns: The ID of the existing or newly created user.
        """
        if not provider:
            raise BadRequestError("A provider must be supplied to upsert user")
        if not email:
            raise BadRequestError("An email must be supplied to upsert user")

        user_id = await UserRepository().get_id_by_email(email)
        if user_id:
            return self._login_response(user_id)

        registration = await RegistrationRepository().read_by_email(email)
        if not registration:
            return RedirectResponse("/?error=registration-not-found")

        # Try to get names from registration data if they aren't provided.
        # This is used on the email callback where only an email exists.
        if not first_name:
            first_name = registration.data.get("First Name", "Unknown")
        if not last_name:
            last_name = registration.data.get("Last Name", "Unknown")

        user = await UserRepository().create(
            registration.id, email, first_name, last_name, provider, avatar_uri
        )
        return self._login_response(user.id, url="/preferences")

    async def redirect_linkedin(self, request: Request) -> RedirectResponse:
        """
        Redirects the user to LinkedIn's OAuth login page to initiate the authentication flow.

        :param request: The incoming FastAPI request object.
        :returns RedirectResponse: A Starlette `RedirectResponse` object configured to redirect to LinkedIn's OAuth.
        """
        callback_url = "/api/auth/callback/linkedin"

        return await oauth_linkedin.oauth.linkedin.authorize_redirect(
            request, callback_url
        )

    async def callback_linkedin(self, request: Request) -> RedirectResponse:
        """
        Handles the callback from LinkedIn OAuth after a user has authenticated.
        It exchanges the authorization code for a token, retrieves user information,
        upserts the user into the database, creates a new session, and sets a session cookie.

        :param request: The incoming FastAPI request object containing the OAuth callback data.

        :returns RedirectResponse: A Starlette `RedirectResponse` object that redirects to the application's root URL,
            with the session ID set as a secure, HTTP-only cookie.
        """
        # Bypass the ID-token nonce check for LinkedIn.
        # LinkedIn's OIDC flow does not return a nonce that matches the
        # one Authlib stores, so authorize_access_token fails otherwise.
        # This only disables the nonce check: Authlib still generates and
        # validates the `state` parameter end to end, so CSRF protection
        # remains intact.
        state_key = f"_state_linkedin_{request.query_params.get('state')}"
        if state_key in request.session:
            request.session[state_key]["data"]["nonce"] = None

        token = await oauth_linkedin.oauth.linkedin.authorize_access_token(request)

        user_info = token.get("userinfo")
        return await self._upsert_user(
            "linkedin",
            email=user_info["email"],
            first_name=user_info.get("given_name", ""),
            last_name=user_info.get("family_name", ""),
            avatar_uri=user_info.get("picture"),
        )

    @staticmethod
    async def redirect_google(request: Request) -> RedirectResponse:
        """
        Redirects the user to Google's OAuth login page to initiate the authentication flow.

        :param request: The incoming FastAPI request object.
        :returns RedirectResponse: A Starlette `RedirectResponse` object configured to redirect to Google's OAuth.
        """
        callback_url = f"{URL_ROOT}/api/auth/callback/google"
        return await oauth_google.oauth.google.authorize_redirect(request, callback_url)

    async def callback_google(self, request: Request) -> RedirectResponse:
        """
        Handles the callback from Google OAuth after a user has authenticated.
        It exchanges the authorization code for a token, retrieves user information,
        upserts the user into the database, creates a new session, and sets a session cookie.

        :param request: The incoming FastAPI request object containing the OAuth callback data.

        :returns RedirectResponse: A Starlette `RedirectResponse` object that redirects to the application's root URL,
            with the session ID set as a secure, HTTP-only cookie.
        """
        token = await oauth_google.oauth.google.authorize_access_token(request)

        user_info = token["userinfo"]
        return await self._upsert_user(
            "google",
            email=user_info["email"],
            first_name=user_info.get("given_name", ""),
            last_name=user_info.get("family_name", ""),
            avatar_uri=user_info.get("picture"),
        )

    async def redirect_email(self, address: str) -> RedirectResponse:
        """
        Send a login link to the user's email address and redirect to a success screen.

        :param address: Email address to send the link to.
        :returns RedirectResponse: A Starlette `RedirectResponse` to a success screen.
        """

        # Basic validation check
        if not address or not EMAIL_PATTERN.fullmatch(address):
            raise BadRequestError("Invalid email address.")

        # Generate token
        # TODO: Add a unique token ID (jti) that is marked as used after the
        # first login, so a magic link cannot be replayed within its 10 minute
        # lifetime. The token is currently a bearer credential with no
        # server-side single-use tracking.
        exp = datetime.now(UTC) + timedelta(minutes=10)
        data = {
            "email": address,
            "send_time": datetime.now(UTC).timestamp(),
            "exp": exp,
        }
        token = jwt.encode(data, key=SESSION_KEY, algorithm="HS256")

        # Generate HTML
        template = self.get_template("magic-link.html")
        template_data = {
            "url": f"{URL_ROOT}/api/auth/callback/email?token={token}",
        }
        content = template.render(template_data)

        # Send email
        await self.send_message(
            recipient=address,
            subject="YPCEP One-time Email Link",
            html=content,
            allow_dev=True,  # Note that we are allowing emails here in dev!
        )

        response = RedirectResponse("/login/email-success")
        return response

    async def callback_email(self, token: str) -> RedirectResponse:
        """
        Handles the callback for magic-link emails.

        :param token: The email token
        :returns RedirectResponse: A Starlette `RedirectResponse` object that redirects to the application's root URL,
            with the session ID set as an HTTP-only cookie.
        :raises UnauthorizedError: If the provided token is invalid or expired.
        """
        if not token:
            raise UnauthorizedError("Invalid login token")

        try:
            data = jwt.decode(token, key=SESSION_KEY, algorithms=["HS256"])
            email = data.get("email")
            if email is None:
                raise UnauthorizedError("Invalid login link")

        except jwt.exceptions.ExpiredSignatureError:
            raise UnauthorizedError("Login link has expired")

        except jwt.exceptions.PyJWTError:
            raise UnauthorizedError("Invalid login link")

        return await self._upsert_user(provider="email", email=email)

    async def callback_dev(self, token: str) -> RedirectResponse:
        """
        Handles the callback for development-specific authentication.
        It validates the provided token, retrieves user data, upserts the user,
        creates a new session, and sets a session cookie.

        :param token: The development authentication token.

        :returns RedirectResponse: A Starlette `RedirectResponse` object that redirects to the application's root URL,
            with the session ID set as an HTTP-only cookie (insecure for development).

        :raises NotFoundError: If the provided token is unauthorized.
        """
        user_id = auth_dev.auth_dev(token)
        return self._login_response(user_id, secure=False)  # Insecure for dev!

    async def delete_account(self) -> bool:
        user_id = await self.subject_id
        success = await UserRepository(self.token).delete(user_id)
        if not success:
            raise NotFoundError("User not found")

        return True
