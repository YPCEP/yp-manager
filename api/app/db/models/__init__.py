from app.db.models.activity import Activity, ActivityHistory, ActivityType
from app.db.models.assignment import Assignment, AssignmentHistory
from app.db.models.audit import AuditLog, LogUserLink
from app.db.models.chat import Chat
from app.db.models.comment import Comment, CommentHistory, CommentSubscription
from app.db.models.connection import Connection
from app.db.models.email import Email
from app.db.models.file import File
from app.db.models.group import (
    Group,
    GroupHistory,
    GroupLeaderLink,
    GroupMemberLink,
)
from app.db.models.invitation import Invitation
from app.db.models.kbcontent import KBContent
from app.db.models.match import MatchCache, MatchFeedback
from app.db.models.oauth import (
    OAuthAuthorizationCode,
    OAuthClient,
    OAuthRefreshToken,
)
from app.db.models.preferences import Preferences, PreferencesHistory
from app.db.models.prompt import Prompt
from app.db.models.registration import Registration, RegistrationHistory
from app.db.models.role import Role
from app.db.models.task import Task
from app.db.models.user import User
