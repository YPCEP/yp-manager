import logging
import mimetypes
import re
import uuid
from datetime import UTC, datetime
from typing import List

from app.config import settings
from app.db.data_utils import DataUtils
from app.db.models import File, Registration
from app.db.repositories.base import (
    DataModel,
    GenericRepository,
    QueryModel,
    no_audit,
)
from app.exceptions import BadRequestError, NotFoundError
from app.services.auth.authorization import AuthorizationService
from app.shared.s3 import S3Core
from sqlalchemy import select
from starlette.datastructures import UploadFile

logger = logging.getLogger(__name__)
MAX_SIZE = 80 * 1024 * 1024  # 80MB


def _safe_filename(filename: str | None) -> str:
    """
    Normalize a client-supplied filename for use inside an S3 key.

    The upload filename is attacker controlled. Stripping directory
    separators and non-alphanumeric characters keeps it from introducing
    unexpected path segments or characters into the object key and URL.
    """
    base = (filename or "").replace("\\", "/").split("/")[-1]
    base = re.sub(r"[^A-Za-z0-9._-]", "_", base)
    base = base.strip("._")
    return base or "file"


def _display_filename(filename: str | None) -> str:
    """
    Return the client filename for display, without any directory parts.

    Unlike `_safe_filename`, the original characters are kept so the name
    shown to users matches what they uploaded. The value is only ever
    rendered as text, never used in a key or path.
    """
    base = (filename or "").replace("\\", "/").split("/")[-1]
    return base or "file"


class FileModelPublic(DataModel):
    id: str
    uri: str
    name: str | None
    s3_key: str | None
    registration_id: str
    upload_date: datetime
    uploader_id: str | None
    scheduled_deletion_date: datetime | None


class FileContentsModel(FileModelPublic):
    contents: str | None


class FileModel(FileContentsModel):
    embeddings: list[float] | None


class FileQueryModel(QueryModel):
    uploader_id: str | None = None
    registration_ids: str | list[str] | None = None
    embeddings: list[float] | None = None
    only_with_embeddings: bool = False
    only_without_embeddings: bool = False
    only_with_contents: bool = False
    only_without_contents: bool = False


class FileRepository(S3Core, GenericRepository[FileModel, FileQueryModel, File]):
    def __init__(self, token: str | None = None):
        S3Core.__init__(self)
        GenericRepository.__init__(self, token)
        self.model = AuthorizationService()

    async def create(self, registration_id: str, files: list[UploadFile]) -> list[str]:
        """Upload files for a registration, authorized for the current subject."""

        subject_id = await DataUtils(self.token).subject_id
        return await self._create(registration_id, files, subject_id=subject_id)

    @no_audit
    async def create_system(
        self, registration_id: str, files: list[UploadFile]
    ) -> list[str]:
        """
        Upload files for a registration without authorization checks.
        Only for system-level calls, like the registration form flow.
        """
        return await self._create(registration_id, files)

    async def _create(
        self,
        registration_id: str,
        files: list[UploadFile],
        subject_id: str | None = None,
    ) -> list[str]:

        # Check max file size
        # Use the file's size property to avoid loading the whole file into memory.
        if any([file.size > MAX_SIZE for file in files]):
            raise BadRequestError("File size cannot exceed 80 megabytes.")

        # Look for the registration in the database
        stmt = select(Registration).where(Registration.id == registration_id)

        if subject_id is not None:
            writable_registrations = self.model.accessible_registrations(
                subject_id, "write"
            )
            stmt = stmt.where(Registration.id.in_(writable_registrations))

        async with self.session() as session:
            registration = await session.scalar(stmt)
            if not registration:
                raise NotFoundError("Registration not found or is inaccessible")

            s3 = self.s3_client()
            created_files = []
            # Upload files
            for file in files:
                await file.seek(0)
                uid = uuid.uuid4().hex[:16]
                filename = f"registration-data/{uid}-{_safe_filename(file.filename)}"
                uri = f"{settings.s3_public_root}/{filename}"

                # Track file in DB
                db_file = File(
                    uri=uri,
                    name=_display_filename(file.filename),
                    s3_key=filename,
                    registration_id=registration.id,
                    uploader_id=subject_id,
                )
                session.add(db_file)
                created_files.append(uri)

                mime, _ = mimetypes.guess_type(filename)

                s3.upload_fileobj(
                    file.file,
                    settings.s3_bucket_name,
                    filename,
                    ExtraArgs={"ContentType": mime or "binary/octet-stream"},
                )

                # Commit each time. If we didn't, and an error occurred on a single file, no files would be tracked.
                await session.commit()

                if subject_id is not None:
                    await self.audit_log(
                        db_file.id,
                        "file",
                        "create",
                        None,
                        FileModel.model_validate(db_file),
                    )

        return created_files

    async def _list(
        self, query: FileQueryModel, system: bool = False
    ) -> list[FileModel]:
        """
        Search through uploaded files. Set `system` to True to skip authorization.
        """

        if isinstance(query.registration_ids, str):
            query.registration_ids = [query.registration_ids]

        stmt = select(File).join(Registration, Registration.id == File.registration_id)

        if query.limit > 0:
            stmt = stmt.limit(query.limit)

        if not system:
            subject_id = await DataUtils(self.token).subject_id
            readable_registrations = self.model.accessible_registrations(
                subject_id, "read"
            )

            stmt = stmt.where(Registration.id.in_(readable_registrations))

        if query.uploader_id:
            stmt = stmt.where(File.uploader_id == query.uploader_id)

        if query.registration_ids is not None:
            # Auth is already checked above.
            stmt = stmt.where(Registration.id.in_(query.registration_ids))

        if query.only_with_embeddings:
            stmt = stmt.where(File.embeddings.is_not(None))

        if query.only_without_embeddings:
            stmt = stmt.where(File.embeddings.is_(None))

        if query.only_with_contents:
            stmt = stmt.where(File.contents.is_not(None))

        if query.only_without_contents:
            stmt = stmt.where(File.contents.is_(None))

        if query.embeddings:
            stmt = stmt.order_by(File.embeddings.cosine_distance(query.embeddings))
        else:
            stmt = stmt.order_by(File.uploader_id.desc())

        async with self.session() as session:
            results = await session.scalars(stmt)
            models = [FileModel.model_validate(result) for result in results]

            await self.audit_log([model.id for model in models], "file", "read")
            return models

    async def list(self, query: FileQueryModel) -> list[FileModel]:
        """
        Search through uploaded files (limited to what the user can see).
        """
        return await self._list(query)

    async def list_system(self, query: FileQueryModel) -> List[FileModel]:
        """
        Search through uploaded files without authorization (for internal/cron use).
        """
        return await self._list(query, system=True)

    async def delete(self, file_id: str):
        subject_id = await DataUtils(self.token).subject_id
        writable_registrations = self.model.accessible_registrations(
            subject_id, "write"
        )

        stmt = (
            select(File)
            .where(File.id == file_id)
            .where(File.registration_id.in_(writable_registrations))
        )
        async with self.session() as session:
            db_file = await session.scalar(stmt)
            if not db_file:
                raise NotFoundError("File not found or inaccessible")

            before = FileModel.model_validate(db_file)

            if db_file.s3_key:
                self.s3_client().delete_object(
                    Bucket=settings.s3_bucket_name, Key=db_file.s3_key
                )
            else:
                logger.debug(
                    f"File {db_file.id} has no s3 key. It will not be deleted from storage."
                )

            await session.delete(db_file)
            await session.commit()

            await self.audit_log(file_id, "file", "delete", before)

    @no_audit
    async def purge_expired_files(self) -> int:
        """
        Delete files whose scheduled deletion date has passed, from
        storage and the database. System level, for the cron worker.
        """
        stmt = (
            select(File)
            .where(File.scheduled_deletion_date.is_not(None))
            .where(File.scheduled_deletion_date < datetime.now(UTC))
        )

        s3 = self.s3_client()
        purged = 0

        async with self.session() as session:
            for db_file in await session.scalars(stmt):
                if db_file.s3_key:
                    s3.delete_object(Bucket=settings.s3_bucket_name, Key=db_file.s3_key)
                else:
                    logger.debug(
                        "File %s has no s3 key. It will not be deleted from storage.",
                        db_file.id,
                    )

                await session.delete(db_file)
                purged += 1

            await session.commit()

        return purged
