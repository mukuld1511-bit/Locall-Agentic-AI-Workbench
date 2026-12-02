"""Scratch-Built Sovereign Corporate Calendar & RFC-5545 (.ics) Scheduling Engine.

Features:
- Pure Python SQLite calendar store (`data/corporate_ops.db`)
- Real conflict detection between overlapping meetings
- Automatic free working-hour slot finder (`09:00` - `18:00`)
- Generates valid RFC-5545 `.ics` calendar invite files in `data/calendar/`
- Optional automatic internal email notification via `MAIL_ENGINE`
"""

from __future__ import annotations

import json
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

ROOT_DIR = Path(__file__).resolve().parents[2]
OPS_DB_PATH = ROOT_DIR / "data" / "corporate_ops.db"
CALENDAR_DIR = ROOT_DIR / "data" / "calendar"


def _now() -> datetime:
    return datetime.now().replace(second=0, microsecond=0)


def _parse_iso(val: str) -> datetime:
    clean = str(val or "").strip().replace("Z", "")
    # Support YYYY-MM-DD HH:MM or YYYY-MM-DDTHH:MM(:SS)
    clean = clean.replace(" ", "T")
    return datetime.fromisoformat(clean)


def _normalize_attendees(raw: Any) -> List[str]:
    if not raw:
        return []
    if isinstance(raw, list):
        items = raw
    else:
        items = str(raw).replace(";", ",").split(",")
    out: List[str] = []
    for item in items:
        s = str(item).strip()
        if not s:
            continue
        if "@" not in s:
            s = f"{s.lower()}@apexcorp.local"
        out.append(s.lower())
    return out


class SovereignCalendarEngine:
    def __init__(self, db_path: Path = OPS_DB_PATH, cal_dir: Path = CALENDAR_DIR):
        self.db_path = db_path
        self.cal_dir = cal_dir
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self.cal_dir.mkdir(parents=True, exist_ok=True)
        self._init_schema()
        self._seed_events()

    def _conn(self) -> sqlite3.Connection:
        c = sqlite3.connect(str(self.db_path))
        c.row_factory = sqlite3.Row
        return c

    def _init_schema(self) -> None:
        with self._conn() as conn:
            conn.execute("""
            CREATE TABLE IF NOT EXISTS corporate_calendar (
                event_id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                start_iso TEXT NOT NULL,
                end_iso TEXT NOT NULL,
                location TEXT NOT NULL DEFAULT 'Boardroom A (On-Prem)',
                organizer TEXT NOT NULL DEFAULT 'admin@apexcorp.local',
                attendees_json TEXT NOT NULL DEFAULT '[]',
                agenda TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL DEFAULT 'CONFIRMED',
                ics_path TEXT,
                created_at TEXT NOT NULL
            )
            """)
            conn.execute("CREATE INDEX IF NOT EXISTS idx_cal_start ON corporate_calendar(start_iso)")
            conn.commit()

    def _write_ics(
        self,
        event_id: str,
        title: str,
        start_iso: str,
        end_iso: str,
        location: str,
        organizer: str,
        attendees: List[str],
        agenda: str,
    ) -> str:
        dt_start = _parse_iso(start_iso).strftime("%Y%m%dT%H%M%S")
        dt_end = _parse_iso(end_iso).strftime("%Y%m%dT%H%M%S")
        dt_stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        lines = [
            "BEGIN:VCALENDAR",
            "VERSION:2.0",
            "PRODID:-//Sovereign Corporate AI Workbench//EN",
            "CALSCALE:GREGORIAN",
            "BEGIN:VEVENT",
            f"UID:{event_id}@apexcorp.local",
            f"DTSTAMP:{dt_stamp}",
            f"DTSTART:{dt_start}",
            f"DTEND:{dt_end}",
            f"SUMMARY:{title}",
            f"LOCATION:{location}",
            f"ORGANIZER:MAILTO:{organizer}",
        ]
        for att in attendees:
            lines.append(f"ATTENDEE;RSVP=TRUE:MAILTO:{att}")
        safe_agenda = agenda.replace("\n", "\\n")
        lines.extend([
            f"DESCRIPTION:{safe_agenda}",
            "STATUS:CONFIRMED",
            "END:VEVENT",
            "END:VCALENDAR",
            "",
        ])
        ics_file = self.cal_dir / f"{event_id}.ics"
        ics_file.write_text("\r\n".join(lines), encoding="utf-8")
        return str(ics_file)

    def _seed_events(self) -> None:
        with self._conn() as conn:
            count = conn.execute("SELECT COUNT(*) FROM corporate_calendar").fetchone()[0]
            if count > 0:
                return
            today = _now().replace(hour=0, minute=0)
            tomorrow = today + timedelta(days=1)
            day_after = today + timedelta(days=2)

            seeds = [
                (
                    "CAL-201",
                    "Q4 Executive Variance & Treasury Alignment",
                    today.replace(hour=10, minute=0).isoformat(timespec="minutes"),
                    today.replace(hour=11, minute=0).isoformat(timespec="minutes"),
                    "Executive Suite B / Sovereign Meet",
                    "cfo@apexcorp.local",
                    ["admin@apexcorp.local", "cfo@apexcorp.local", "director_303@apexcorp.local"],
                    "Review +7.9% ENG cloud-free compute capex variance and Q4 close milestones.",
                ),
                (
                    "CAL-202",
                    "SOC2 Type II Audit Evidence Walkthrough",
                    today.replace(hour=14, minute=30).isoformat(timespec="minutes"),
                    today.replace(hour=15, minute=30).isoformat(timespec="minutes"),
                    "InfoSec War Room",
                    "secops@apexcorp.local",
                    ["admin@apexcorp.local", "secops@apexcorp.local", "legal@apexcorp.local"],
                    "Audit SHA-256 tamper-evident ledger, Zero-Egress DLP logs, and VND-05 NDA hold.",
                ),
                (
                    "CAL-203",
                    "Engineering & Sovereign AI Sprint Planning",
                    tomorrow.replace(hour=10, minute=0).isoformat(timespec="minutes"),
                    tomorrow.replace(hour=11, minute=0).isoformat(timespec="minutes"),
                    "Tech Wing B — Room 402",
                    "manager_202@apexcorp.local",
                    ["manager_202@apexcorp.local", "siddharth.j@apexcorp.local", "admin@apexcorp.local"],
                    "Plan corporate multi-agent workflows and latency benchmarks on local GB10 cluster.",
                ),
                (
                    "CAL-204",
                    "FinCore 3-Year Enterprise Renewal Steering",
                    day_after.replace(hour=15, minute=0).isoformat(timespec="minutes"),
                    day_after.replace(hour=16, minute=0).isoformat(timespec="minutes"),
                    "Boardroom A",
                    "sales@apexcorp.local",
                    ["sales@apexcorp.local", "cfo@apexcorp.local", "legal@apexcorp.local", "director_303@apexcorp.local"],
                    "Evaluate 8% multi-year volume discount and legal indemnity clauses.",
                ),
            ]
            now_iso = datetime.now(timezone.utc).isoformat()
            for eid, title, st, en, loc, org, atts, ag in seeds:
                ics = self._write_ics(eid, title, st, en, loc, org, atts, ag)
                conn.execute(
                    """
                    INSERT INTO corporate_calendar (
                        event_id, title, start_iso, end_iso, location, organizer,
                        attendees_json, agenda, status, ics_path, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'CONFIRMED', ?, ?)
                    """,
                    (eid, title, st, en, loc, org, json.dumps(atts), ag, ics, now_iso),
                )
            conn.commit()

    def _row_to_dict(self, r: sqlite3.Row) -> Dict[str, Any]:
        d = dict(r)
        try:
            d["attendees"] = json.loads(d.pop("attendees_json") or "[]")
        except Exception:
            d["attendees"] = []
        return d

    def list_events(
        self,
        date_from: Optional[str] = None,
        date_to: Optional[str] = None,
        attendee: Optional[str] = None,
        include_cancelled: bool = False,
    ) -> Dict[str, Any]:
        sql = "SELECT * FROM corporate_calendar WHERE 1=1"
        params: List[Any] = []
        if not include_cancelled:
            sql += " AND status != 'CANCELLED'"
        if date_from:
            sql += " AND start_iso >= ?"
            params.append(date_from.strip())
        if date_to:
            to_bound = date_to.strip()
            if len(to_bound) == 10:
                to_bound += "T23:59:59"
            sql += " AND start_iso <= ?"
            params.append(to_bound)
        if attendee:
            sql += " AND (attendees_json LIKE ? OR organizer LIKE ?)"
            att_q = f"%{attendee.strip().lower()}%"
            params.extend([att_q, att_q])
        sql += " ORDER BY start_iso ASC"
        with self._conn() as conn:
            rows = conn.execute(sql, params).fetchall()
        events = [self._row_to_dict(r) for r in rows]
        return {"ok": True, "count": len(events), "events": events}

    def find_free_slots(self, date_str: str, duration_minutes: int = 60) -> Dict[str, Any]:
        """Compute conflict-free corporate working slots (09:00 - 18:00) on a target YYYY-MM-DD date."""
        try:
            day = datetime.fromisoformat(date_str.strip()[:10])
        except Exception:
            day = _now().replace(hour=0, minute=0) + timedelta(days=1)
        day_label = day.strftime("%Y-%m-%d")
        existing = self.list_events(date_from=day_label, date_to=day_label)["events"]

        busy: List[tuple[datetime, datetime]] = []
        for ev in existing:
            try:
                busy.append((_parse_iso(ev["start_iso"]), _parse_iso(ev["end_iso"])))
            except Exception:
                continue

        work_start = day.replace(hour=9, minute=0, second=0)
        work_end = day.replace(hour=18, minute=0, second=0)
        step = timedelta(minutes=30)
        dur = timedelta(minutes=max(15, int(duration_minutes)))

        free: List[Dict[str, str]] = []
        cursor = work_start
        while cursor + dur <= work_end:
            cand_end = cursor + dur
            overlaps = any(cursor < b_end and cand_end > b_start for b_start, b_end in busy)
            if not overlaps:
                free.append({
                    "start_iso": cursor.isoformat(timespec="minutes"),
                    "end_iso": cand_end.isoformat(timespec="minutes"),
                    "label": f"{cursor.strftime('%H:%M')} - {cand_end.strftime('%H:%M')}",
                })
            cursor += step
        return {"ok": True, "date": day_label, "duration_minutes": int(duration_minutes), "free_slots": free}

    def schedule_meeting(
        self,
        title: str,
        start_iso: str,
        end_iso: Optional[str] = None,
        attendees: Any = None,
        location: str = "Boardroom A (On-Prem)",
        organizer: str = "admin@apexcorp.local",
        agenda: str = "",
        send_invites: bool = False,
    ) -> Dict[str, Any]:
        try:
            dt_start = _parse_iso(start_iso)
            dt_end = _parse_iso(end_iso) if end_iso else (dt_start + timedelta(minutes=60))
        except Exception as exc:
            return {"ok": False, "error": f"Invalid date/time format: {exc}. Use YYYY-MM-DDTHH:MM."}

        if dt_end <= dt_start:
            return {"ok": False, "error": "Meeting end time must be after start time."}

        att_list = _normalize_attendees(attendees)
        if organizer not in att_list:
            att_list.insert(0, organizer)

        # Conflict check against confirmed events on same day
        day_label = dt_start.strftime("%Y-%m-%d")
        existing = self.list_events(date_from=day_label, date_to=day_label)["events"]
        conflicts = []
        for ev in existing:
            try:
                es = _parse_iso(ev["start_iso"])
                ee = _parse_iso(ev["end_iso"])
                if dt_start < ee and dt_end > es:
                    conflicts.append({"event_id": ev["event_id"], "title": ev["title"], "start": ev["start_iso"], "end": ev["end_iso"]})
            except Exception:
                continue

        event_id = f"CAL-{uuid.uuid4().hex[:5].upper()}"
        st_str = dt_start.isoformat(timespec="minutes")
        en_str = dt_end.isoformat(timespec="minutes")
        ics_path = self._write_ics(event_id, title.strip(), st_str, en_str, location, organizer, att_list, agenda)
        now_iso = datetime.now(timezone.utc).isoformat()

        with self._conn() as conn:
            conn.execute(
                """
                INSERT INTO corporate_calendar (
                    event_id, title, start_iso, end_iso, location, organizer,
                    attendees_json, agenda, status, ics_path, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'CONFIRMED', ?, ?)
                """,
                (event_id, title.strip(), st_str, en_str, location, organizer, json.dumps(att_list), agenda, ics_path, now_iso),
            )
            conn.commit()

        email_dispatch = None
        if send_invites and att_list:
            try:
                from tools.corporate.mail_engine import MAIL_ENGINE
                invite_body = (
                    f"You are invited to a Sovereign Corporate Meeting.\n\n"
                    f"Event ID : {event_id}\n"
                    f"Title    : {title.strip()}\n"
                    f"When     : {st_str} to {en_str}\n"
                    f"Location : {location}\n"
                    f"Organizer: {organizer}\n\n"
                    f"Agenda:\n{agenda or 'Standard executive sync.'}\n\n"
                    f"Calendar Artifact: {ics_path}"
                )
                email_dispatch = MAIL_ENGINE.send_email(
                    to_addrs=[a for a in att_list if a != organizer] or att_list,
                    subject=f"Meeting Invite: {title.strip()} ({st_str})",
                    body=invite_body,
                    sender=organizer,
                    sender_name=organizer.split("@")[0].title(),
                )
            except Exception:
                email_dispatch = None

        return {
            "ok": True,
            "event_id": event_id,
            "title": title.strip(),
            "start_iso": st_str,
            "end_iso": en_str,
            "location": location,
            "attendees": att_list,
            "ics_path": ics_path,
            "conflicts_detected": conflicts,
            "invite_email": email_dispatch,
        }

    def update_event_status(self, event_id: str, status: str = "CANCELLED") -> Dict[str, Any]:
        st = status.upper().strip()
        if st not in ("CONFIRMED", "CANCELLED", "RESCHEDULED"):
            return {"ok": False, "error": "Status must be CONFIRMED, CANCELLED, or RESCHEDULED."}
        with self._conn() as conn:
            row = conn.execute("SELECT * FROM corporate_calendar WHERE event_id = ?", (event_id,)).fetchone()
            if not row:
                return {"ok": False, "error": f"Event '{event_id}' not found."}
            conn.execute("UPDATE corporate_calendar SET status = ? WHERE event_id = ?", (st, event_id))
            conn.commit()
        return {"ok": True, "event_id": event_id, "status": st}


CALENDAR_ENGINE = SovereignCalendarEngine()
