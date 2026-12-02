"""Corporate Productivity Tools Built From Scratch (Mail, Calendar, Tasks, Directory).

100% air-gapped local implementations backed by SQLite + RFC-5322 (.eml) + RFC-5545 (.ics).
No third-party cloud SDKs or external APIs.
"""

from .mail_engine import MAIL_ENGINE, SovereignMailEngine
from .calendar_engine import CALENDAR_ENGINE, SovereignCalendarEngine
from .tasks_engine import TASKS_ENGINE, SovereignTasksEngine
from .directory_engine import DIRECTORY_ENGINE, CorporateDirectoryEngine

__all__ = [
    "MAIL_ENGINE",
    "SovereignMailEngine",
    "CALENDAR_ENGINE",
    "SovereignCalendarEngine",
    "TASKS_ENGINE",
    "SovereignTasksEngine",
    "DIRECTORY_ENGINE",
    "CorporateDirectoryEngine",
]
