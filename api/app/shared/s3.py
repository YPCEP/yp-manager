import boto3
from app.config import settings
from botocore.config import Config


class S3Core:
    def __init__(self):
        pass

    @staticmethod
    def s3_client():
        return boto3.client(
            "s3",
            endpoint_url=settings.s3_endpoint,
            aws_access_key_id=settings.s3_access_id,
            aws_secret_access_key=settings.s3_access_key,
            region_name=settings.s3_region,
            # Force SigV4. botocore otherwise defaults to SigV2 for us-east-1,
            # which versity and Backblaze B2 reject for pre-signed requests.
            config=Config(signature_version="s3v4"),
        )

    def presigned_put_url(self, key: str, content_type: str) -> str:
        """
        Create a pre-signed URL for a client to upload one object directly to storage.
        """
        return self.s3_client().generate_presigned_url(
            "put_object",
            Params={
                "Bucket": settings.s3_bucket_name,
                "Key": key,
                "ContentType": content_type,
            },
            ExpiresIn=settings.s3_url_expiry,
        )

    def presigned_get_url(self, key: str) -> str:
        """
        Create a pre-signed URL for a client to download one object.

        Response-header overrides are not requested, because Backblaze B2
        rejects them on anonymous pre-signed requests.
        """
        return self.s3_client().generate_presigned_url(
            "get_object",
            Params={"Bucket": settings.s3_bucket_name, "Key": key},
            ExpiresIn=settings.s3_url_expiry,
        )
