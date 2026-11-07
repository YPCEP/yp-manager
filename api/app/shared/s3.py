import boto3
from app.config import settings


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
        )
