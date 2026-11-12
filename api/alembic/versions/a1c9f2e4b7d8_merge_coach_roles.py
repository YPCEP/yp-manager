"""Merge the "coachmentor" role into the "coach" role.

The separate "coach" (coach only) and "coachmentor" roles were
functionally identical, so they are merged into the surviving "coach"
role, which is renamed to "Coach and Mentor".

References to the removed "coachmentor" role are reassigned or stripped:
registrations are moved to "coach", role access and matching arrays are
cleaned, and stored registration form data is normalized.

Revision ID: a1c9f2e4b7d8
Revises: d1f4a7b92c30
Create Date: 2026-11-20 12:00:00.000000

"""

from typing import Sequence, Union

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "a1c9f2e4b7d8"
down_revision: Union[str, Sequence[str], None] = "d1f4a7b92c30"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Merge the "coachmentor" role into the "coach" role."""
    # Re-point foreign keys before removing the old role.
    op.execute("UPDATE registration SET role_id = 'coach' WHERE role_id = 'coachmentor'")
    op.execute(
        "UPDATE \"user\" SET proxy_role_id = 'coach' WHERE proxy_role_id = 'coachmentor'"
    )
    op.execute("UPDATE matchcache SET role = 'coach' WHERE role = 'coachmentor'")

    # Strip the removed role from every role's access and matching arrays.
    op.execute(
        """
        UPDATE role
        SET can_read_ids = array_remove(can_read_ids, 'coachmentor'),
            can_write_ids = array_remove(can_write_ids, 'coachmentor'),
            match_roles = array_remove(match_roles, 'coachmentor')
        """
    )

    # Update role requirements held in activity type arrays.
    op.execute(
        """
        UPDATE activitytype
        SET required_role_ids = array_replace(required_role_ids, 'coachmentor', 'coach')
        WHERE 'coachmentor' = ANY(required_role_ids)
        """
    )

    # Normalize stored registration form data.
    op.execute(
        """
        UPDATE registration
        SET data = jsonb_set(data, '{Register As}', '"coach"')
        WHERE data->>'Register As' = 'coachmentor'
        """
    )

    # Remove the obsolete role before renaming, since names are unique.
    op.execute("DELETE FROM role WHERE id = 'coachmentor'")

    # Rename the surviving role.
    op.execute("UPDATE role SET name = 'Coach and Mentor' WHERE id = 'coach'")


def downgrade() -> None:
    """Recreate the separate "coachmentor" role.

    The exact split of registrations back into the two roles cannot be
    recovered, so only the role itself and the coach name are restored.
    """
    # Rename first, since role names are unique.
    op.execute("UPDATE role SET name = 'Coach' WHERE id = 'coach'")
    op.execute(
        """
        INSERT INTO role (id, name, can_read_ids, can_write_ids, features, flags, match_roles)
        VALUES (
            'coachmentor',
            'Coach and Mentor',
            '{"mentor", "youngprofessional"}',
            '{}',
            '{managepanel,activity_management,assignment_management}',
            '{assignment_target,activity_target}',
            '{youngprofessional}'
        )
        ON CONFLICT (id) DO NOTHING
        """
    )
