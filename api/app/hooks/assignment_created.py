from app.shared.db import DBCore


class AssignmentCreatedHook:
    """
    Hook to capture assignment creation for analytics.

    This runs at system level and requires no authorization.
    """

    async def evaluate(self, assignment_id: str):
        """
        Capture the creation of an assignment for both participants.
        """

        # Local import to prevent circular dependency.
        from app.db.models import Assignment
        from app.shared.analytics import posthog_client
        from sqlalchemy import select

        async with DBCore.session() as session:
            stmt = select(Assignment).where(Assignment.id == assignment_id)
            db_assignment = await session.scalar(stmt)
            if not db_assignment:
                return

            posthog_client.capture(
                distinct_id=db_assignment.parent_id,
                event="assignment_created",
                properties={
                    "id": db_assignment.id,
                    "type": "parent",
                    "parent": db_assignment.parent_id,
                    "child": db_assignment.child_id,
                },
                timestamp=db_assignment.created_date,
            )

            posthog_client.capture(
                distinct_id=db_assignment.child_id,
                event="assignment_created",
                properties={
                    "id": db_assignment.id,
                    "type": "child",
                    "parent": db_assignment.parent_id,
                    "child": db_assignment.child_id,
                },
                timestamp=db_assignment.created_date,
            )
