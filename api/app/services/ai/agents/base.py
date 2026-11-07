from dataclasses import dataclass


@dataclass
class ChatDependencies:
    token: str
    user_id: str
    registration_id: str
    context: "ChatContext | None" = None
    match_count: int = 0
