import httpx
from app.config import Environment, settings
from app.db.repositories.file import FileRepository
from app.db.repositories.group import GroupQueryModel, GroupRepository
from app.db.repositories.registration import (
    RegistrationRepository,
    RegistrationUpdateModel,
)
from app.db.repositories.role import RoleRepository
from app.services.forms.schema import CoachRegistrationData, YPRegistrationData
from app.services.invitation import InvitationService
from app.shared.analytics import posthog_client
from app.shared.email import EmailCore
from app.shared.s3 import S3Core
from fastapi import HTTPException
from pydantic import BaseModel
from pydantic_core import ValidationError


class OpenGroup(BaseModel):
    """
    Basic class for open group data.
    This is sent to the frontend.
    """

    id: str
    name: str


class FormService(S3Core, EmailCore):
    """
    This class handles form submission and captcha validation.

    It inherits from S3Core and EmailCore, does not require authentication.
    """

    @staticmethod
    async def get_open_groups() -> list[OpenGroup]:
        """
        Get the name and ID of open groups.
        """
        groups = await GroupRepository().list(GroupQueryModel(open_only=True))
        return [
            OpenGroup.model_validate(group, from_attributes=True, extra="ignore")
            for group in groups
        ]

    @staticmethod
    async def check_email(email: str) -> bool:
        """
        Check if an active or pending registration exists for an email.

        :param str email: Email to check.

        :returns bool: True if registration exists, False otherwise.
        """
        email = email.strip()
        if not email or "@" not in email:
            return False

        reg_repo = RegistrationRepository()
        existing = await reg_repo.read_by_email(email)
        if not existing and email != email.lower():
            existing = await reg_repo.read_by_email(email.lower())

        return existing is not None

    @staticmethod
    def _validate_registration_data(role_id: str, data):
        """
        Normalize form data (empty strings become None) and validate it
        against the schema for the given role.

        :raises HTTPException: If the data does not match the schema.
        """

        # Convert empty strings to None.
        data_dict = {k: (None if v == "" else v) for k, v in data.items()}

        try:
            if role_id == "youngprofessional":
                return YPRegistrationData.model_validate(data_dict)
            return CoachRegistrationData.model_validate(data_dict)
        except ValidationError:
            raise HTTPException(422, "Request data invalid")

    async def _handle_resume(
        self, reg_id: str, registration_data, registration_data_dict: dict
    ):
        """
        Upload the resume, if present, and store its URI in the
        registration data. This is just the resume upload currently.
        """
        resume = registration_data.Resume
        if not resume:
            # Strip resume, since it is an UploadFile and not serializable.
            registration_data_dict.pop("Resume", None)
            return

        if resume.content_type != "application/pdf":
            raise HTTPException(422, "Resume must be a PDF")

        if settings.is_testing:
            resume_uri = "resume.pdf"  # Arbitrary, but referenced in E2E test.
        else:
            resume_uri = await FileRepository().create_system(reg_id, [resume])

        registration_data_dict["Resume"] = resume_uri

        await RegistrationRepository().update_system(
            RegistrationUpdateModel(id=reg_id, data=registration_data_dict)
        )

    @staticmethod
    async def verify_captcha(token: str) -> float:
        """
        Verifies a reCAPTCHA token

        :param str token: Captcha token from frontend

        :returns float: Score between 0 and 1 indicating captcha risk.
        """

        if not token or token == "":
            raise HTTPException(422, "Invalid captcha token")

        url = (
            "https://recaptchaenterprise.googleapis.com/v1/projects/"
            f"{settings.captcha_project_id}/assessments"
            f"?key={settings.captcha_api_key}"
        )
        # Use an async client so the event loop is not blocked while
        # waiting on the captcha API.
        async with httpx.AsyncClient() as client:
            response = await client.post(
                url,
                json={"event": {"token": token, "siteKey": settings.captcha_site_key}},
            )

        if not response.is_success:
            raise HTTPException(500, "Error verifying captcha token")

        data = response.json()
        return data["riskAnalysis"]["score"]

    async def submit_registration(
        self, role_id: str, group_id: str, data
    ) -> bool | str:
        """
        Submits the user registration form. It verifies the captcha while doing so

        :param str role_id: Role of the applicant
        :param str group_id: Group of the applicant
        :param data: Request data

        :returns bool: True if registration is successful, False otherwise
        """
        token = data.get("token")
        if token is None:
            raise HTTPException(422, "Captcha token is required")

        # Only verify captcha in prod.
        if settings.environment == Environment.PRODUCTION:
            captcha_response = await self.verify_captcha(token=token)
            if captcha_response < 0.5:
                # Only capture the score. The full form data contains PII
                # (name, email, resume details) and must not be sent to analytics.
                posthog_client.capture(
                    event="captcha_failed",
                    distinct_id=data.get("email"),
                    properties={"captcha_score": captcha_response},
                )
                return False

        role = await RoleRepository().read(role_id)
        if not role:
            raise HTTPException(422, "Invalid role")

        # Normalize and validate the form data based on role.
        registration_data = self._validate_registration_data(role_id, data)
        registration_data_dict = registration_data.model_dump(by_alias=True)

        # Check if registration already exists with this email
        reg_repo = RegistrationRepository()
        existing_registration = await reg_repo.read_by_email(registration_data.Email)

        if existing_registration:
            # Exists, but inactive
            if existing_registration.status == "pending":
                raise HTTPException(
                    403,
                    "You have already registered with that email. We are currently reviewing your registration.",
                )
            # Exists, but is already active
            else:
                raise HTTPException(
                    403,
                    f"You already have access to the platform. Please login at {settings.url_root} to continue.",
                )

        # Strip resume, for now, since it's an UploadFile.
        if registration_data.Resume:
            del registration_data_dict["Resume"]

        if not group_id:
            raise HTTPException(422, "Invalid group.")

        # Add to DB.
        reg_id = await reg_repo.create(
            role_id=role_id,
            data=registration_data_dict,
            group_id=group_id,
            status="pending",
        )

        await self._handle_resume(reg_id, registration_data, registration_data_dict)

        # If the form came from an invitation, add the assignment.
        invite = data.get("invite")
        if invite:
            await InvitationService.accept_invitation(token=invite)

        # Email applicable region specialist and global leaders.

        recipients = await reg_repo.list_leader_emails(group_id=group_id)

        group = await GroupRepository().read(group_id)
        group_name = group.name if group else "Unknown Group"

        subject = (
            f"New {role.name} registration in {group_name}: "
            f"{registration_data.FirstName} {registration_data.LastName}"
        )

        template = self.get_template("new-registration.html")
        template_data = {
            "role": role.name,
            "group_name": group_name,
            "registration_id": reg_id,
            "first_name": registration_data.FirstName,
            "last_name": registration_data.LastName,
            "data": {str(k): str(v) for k, v in registration_data_dict.items()},
        }
        content = template.render(template_data)

        await self.send_message(recipients, subject, content)

        return True

    async def submit_represented_registration(
        self, role_id: str, group_id: str, data, token: str
    ) -> dict:
        """
        Submits the user registration form on behalf of someone else.
        This does not send notification emails.

        :param str role_id: Role of the applicant
        :param data: Request data
        :param str token: JWT for the user creating the registration.

        :returns: New registration ID.
        """

        if not await RoleRepository().read(role_id):
            raise HTTPException(422, "Invalid role")

        # Normalize and validate the form data based on role.
        registration_data = self._validate_registration_data(role_id, data)
        registration_data_dict = registration_data.model_dump(by_alias=True)

        reg_repo = RegistrationRepository(token=token)
        existing_registration = await reg_repo.read_by_email(registration_data.Email)

        if existing_registration:
            if existing_registration.status == "pending":
                raise HTTPException(422, "Registration already pending")
            raise HTTPException(422, "Registration already active.")

        # Strip resume, for now, since it's an UploadFile.
        if registration_data.Resume:
            del registration_data_dict["Resume"]

        if not group_id:
            raise HTTPException(422, "group_id is required")

        # Add to DB
        # This pre-approves the registration.
        reg_id = await reg_repo.create_represented(
            role_id=role_id, data=registration_data_dict, group_id=group_id
        )

        await self._handle_resume(reg_id, registration_data, registration_data_dict)

        return {"id": reg_id}

    async def create_imported_registration(
        self, role_id, data, token, error_on_duplicate: bool = True
    ) -> str:
        """
        Creates a registration from imported data and returns the ID.
        """

        # Validate.
        if not data.get("Email"):
            raise HTTPException(422, "Email is missing")
        if not data.get("First Name"):
            raise HTTPException(422, "First Name is missing")
        if not data.get("Last Name"):
            raise HTTPException(422, "Last Name is missing")

        reg_repo = RegistrationRepository(token=token)
        return await reg_repo.create_from_data(
            role_id=role_id, data=data, error_on_duplicate=error_on_duplicate
        )

    async def create_blank_registration(self, role_id, token) -> str:
        """
        Creates a blank registration with the given role and returns the ID.
        This is just a wrapper around `create_imported_registration` with predefined data.
        """

        data = {
            "First Name": "(In Progress)",
            "Last Name": "(In Progress)",
            "Email": "Change Me",
            "Note": "You now need to change these fields (and delete this one). "
            "If you didn't mean to create this registration, press the 'Report Issue' button. "
            "Contact an admin to have an account activated for this registration.",
        }

        return await self.create_imported_registration(
            role_id, data, token, error_on_duplicate=False
        )
