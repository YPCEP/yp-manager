import os
from datetime import UTC, datetime, timedelta

import jinja2
import jwt
from app.config import settings
from app.db.repositories.invitation import (
    PendingInvitationModel,
    PendingInvitationRepository,
    PendingInvitationUpdateModel,
)
from app.db.repositories.registration import RegistrationRepository
from app.db.repositories.role import RoleRepository
from app.db.repositories.user import UserRepository
from app.services.auth.authentication import AuthenticationService
from app.shared.analytics import posthog_client
from fastapi import HTTPException
from pydantic import BaseModel

SESSION_KEY = settings.session_key
URL_ROOT = settings.url_root
FORM_ROOT = settings.registration_form_root


class InvitationModel(BaseModel):
    email: str
    first_name: str  # Of the invitee.
    last_name: str  # of the invite.
    registration_id: str
    role: str


class InvitationService(AuthenticationService):
    """
    Service that handles invitations to the platform.
    """

    def __init__(self, token: str):
        super().__init__(token)

        # Env var checks.

        if SESSION_KEY is None:
            raise RuntimeError(
                "SESSION_KEY is not defined, but InvitationService is being used!"
            )

        if URL_ROOT is None:
            raise RuntimeError(
                "URL_ROOT is not defined, but InvitationService is being used!"
            )

    async def create(self, invitation: InvitationModel):
        """
        Create an invitation link that assigns the recipient to be the parent of a registration.
        :returns: Invitation URL that expires in 2 days.
        """

        LIFETIME = 2  # 2 days.

        user_repo = UserRepository(self.token)
        reg_repo = RegistrationRepository(self.token)
        role_repo = RoleRepository(self.token)

        own_id = await self.get_user_id(self.token)
        own_user = await user_repo.read(own_id)
        if not own_user:
            raise HTTPException(404, "You do not exist")

        registration = await reg_repo.read(invitation.registration_id)
        if not registration:
            raise HTTPException(404, "Registration not accessible")

        role = await role_repo.read(invitation.role)
        if not role:
            raise HTTPException(404, "Role does not exist")
        if "assignment_target" not in role.flags:
            raise HTTPException(422, "Role cannot be used for invitation")

        # Create a JWT.
        exp = datetime.now(UTC) + timedelta(days=LIFETIME)
        data = {
            "inviter_id": own_user.registration_id,
            "first_name": invitation.first_name,
            "last_name": invitation.last_name,
            "email": invitation.email,
            "role": invitation.role,
            "registration_id": invitation.registration_id,
            "exp": exp,
        }
        token = jwt.encode(data, key=SESSION_KEY, algorithm="HS256")

        # Craft and email the URL.
        first_name = registration.data.get("First Name", "(No First Name)")
        last_name = registration.data.get("Last Name", "(No Last Name)")

        inviter_name = f"{own_user.first_name} {own_user.last_name}"

        # Generate HTML
        templates_dir = os.path.join(
            os.path.abspath(os.curdir), "app/res/templates/email/"
        )
        env = jinja2.Environment(
            loader=jinja2.FileSystemLoader(templates_dir),
            autoescape=jinja2.select_autoescape(["html", "xml"]),
        )
        template = env.get_template("assignment-invitation.html")

        template_data = {
            "url": f"{FORM_ROOT}/coaches-registration?invite={token}",
            "registration_name": f"{first_name} {last_name}",
            "inviter_name": inviter_name,
            "invitee_name": invitation.first_name,
            "role": role.name,
        }
        content = template.render(template_data)

        # Try to create invitation. This will throw an error if a user with that email exists.
        repo = PendingInvitationRepository(self.token)
        await repo.create(
            PendingInvitationModel(
                email=invitation.email,
                first_name=invitation.first_name,
                last_name=invitation.last_name,
                registration_id=invitation.registration_id,
                role=invitation.role,
                inviter_id=own_user.registration_id,
                token=token,
                expiration=exp,
            )
        )

        # Send email after, in case above fails.
        await self.send_message(
            recipient=invitation.email,
            subject=f"Invitation to manage {first_name} {last_name} on YP Manager.",
            html=content,
            allow_dev=True,  # Note that we are allowing emails here in dev!
        )

        posthog_client.capture("assignment_invitation_sent", properties=data)

    @staticmethod
    async def accept_invitation(token: str):
        """
        Accept an assignment invitation using a JWT.
        This creates a new user account linked to the registration.
        """
        if not token:
            raise HTTPException(401, "Invalid invite token")

        try:
            jwt_data = jwt.decode(token, key=SESSION_KEY, algorithms=["HS256"])
            email = jwt_data.get("email")
            if email is None:
                raise HTTPException(401, "Invalid invite token")

        except jwt.exceptions.ExpiredSignatureError:
            raise HTTPException(401, "Invite token has expired")

        except jwt.exceptions.PyJWTError:
            raise HTTPException(401, "Invalid invite token")

        # TODO: The signed token is accepted without checking that the
        # matching invitation is still pending in the database. A leaked or
        # forwarded token can create the account until the JWT expires.
        # Verify the stored invitation status and consume it atomically.
        await PendingInvitationRepository().accept(
            PendingInvitationUpdateModel(
                email=email,
                role=jwt_data["role"],
                first_name=jwt_data["first_name"],
                last_name=jwt_data["last_name"],
                registration_id=jwt_data["registration_id"],
                inviter_id=jwt_data["inviter_id"],
                token=token,
            )
        )
