from typing import Literal

from app.db.models import Assignment, Group, Registration, Role, User
from sqlalchemy import and_, func, literal, select, union
from sqlalchemy.orm import aliased
from sqlalchemy.sql import CompoundSelect, Select

SqlExpression = Select | CompoundSelect


class AuthorizationService:
    """
    Main AuthorizationModel class for the application.
    Returns SQLAlchemy expressions to be executed by the caller or used as subqueries.
    """

    def _get_subject_cte(self, subject_id: str):
        """
        Get the subject's effective role, considering proxy roles if present.
        """
        ProxyRole = aliased(Role)
        TrueRole = aliased(Role)

        # noinspection PyTypeChecker
        base_query = (
            select(
                # Use Coalesce to pick proxy_role columns first, then real_role.
                func.coalesce(ProxyRole.id, TrueRole.id).label("role_id"),
                func.coalesce(ProxyRole.features, TrueRole.features).label("features"),
                func.coalesce(ProxyRole.can_read_ids, TrueRole.can_read_ids).label(
                    "can_read_ids"
                ),
                func.coalesce(ProxyRole.can_write_ids, TrueRole.can_write_ids).label(
                    "can_write_ids"
                ),
            )
            .select_from(User)
            .join(User.registration)
            .join(TrueRole, Registration.role)
            .outerjoin(ProxyRole, User.proxy_role)
            .where(User.id == subject_id)
        ).cte()

        return base_query

    def accessible_roles(
        self, subject_id: str, action: Literal["read", "write"]
    ) -> SqlExpression:
        """
        Returns a SQL expression selecting the IDs of all roles the subject can access.
        :param subject_id: The user ID of the subject. This is usually the user making the request.
        :param action: The action for which to retrieve accessible roles ("read" or "write").
        """
        subject_cte = self._get_subject_cte(subject_id)

        # Select IDs based on action.
        target_col = (
            subject_cte.c.can_read_ids
            if action == "read"
            else subject_cte.c.can_write_ids
        )

        return select(func.unnest(target_col)).select_from(subject_cte)

    def accessible_groups(self, subject_id: str) -> SqlExpression:
        """
        Returns a SQL expression selecting the IDs of all groups the subject leads.
        :param subject_id: The user ID of the subject. This is usually the user making the request.
        """
        subject_cte = self._get_subject_cte(subject_id)

        # Directly led groups.
        led_groups_stmt = (
            select(Group.id)
            .join(User.registration)
            .join(Registration.led_groups)
            .where(User.id == subject_id)
        )

        # If subject has 'allgroups', return ALL group IDs.
        all_groups_stmt = (
            select(Group.id)
            .join(subject_cte, literal(True))
            .where(subject_cte.c.features.contains(["allgroups"]))
        )

        return union(led_groups_stmt, all_groups_stmt)

    def accessible_registrations(
        self, subject_id: str, action: Literal["read", "write"]
    ) -> SqlExpression:
        """
        Returns a SQL expression selecting registration IDs the subject can access.
        :param subject_id: The user ID of the subject. This is usually the user making the request.
        :param action: The action for which to retrieve accessible registrations ("read" or "write").
        """
        subject_cte = self._get_subject_cte(subject_id)

        # Select IDs based on action.
        accessible_role_ids = (
            subject_cte.c.can_read_ids
            if action == "read"
            else subject_cte.c.can_write_ids
        )

        # Rules for accessibility:
        # Role id must be readable or writable.
        # And one of:
        # Match Registrations that share a group with the subject,
        # OR match Registrations in a group led by the subject.
        # Extend to:
        # Registrations directly assigned to the subject.

        queries = []

        # Check allgroups permission.
        query_global = (
            select(Registration.id)
            .join(subject_cte, literal(True))
            .where(
                and_(
                    subject_cte.c.features.contains(["allgroups"]),  # Contains.
                    Registration.role_id == func.any(accessible_role_ids),
                )
            )
        )
        queries.append(query_global)

        # Query groups the subject leads or is in.
        groups_subquery = (
            select(Group.id)
            .join(User.registration)
            .join(Registration.groups)  # Groups in.
            .where(User.id == subject_id)
        ).union(
            select(Group.id)
            .join(User.registration)
            .join(Registration.led_groups)  # Groups led.
            .where(User.id == subject_id)
        )

        group_reg_query = (
            select(Registration.id)
            .join(subject_cte, literal(True))
            .where(Registration.role_id == func.any(accessible_role_ids))
            .where(Registration.groups.any(Group.id.in_(groups_subquery)))
            # Exclude check when allgroups is enabled.
            .where(~subject_cte.c.features.contains(["allgroups"]))  # Contains.
        )
        queries.append(group_reg_query)

        # Extend to direct assignments.
        assignments_query = (
            select(Assignment.child_id)
            .join(User.registration)
            .join(Registration.led_assignments)
            .where(User.id == subject_id)
        )
        queries.append(assignments_query)

        # Users can access their own registration.
        own_reg_query = select(User.registration_id).where(User.id == subject_id)
        queries.append(own_reg_query)

        return union(*queries)

    def accessible_features(self, subject_id: str) -> SqlExpression:
        """
        Returns a SQL expression selecting the features list of the subject's role.
        """
        subject_cte = self._get_subject_cte(subject_id)
        return select(func.unnest(subject_cte.c.features)).select_from(subject_cte)
