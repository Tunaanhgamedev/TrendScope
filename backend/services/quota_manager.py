"""YouTube Data API quota tracking (PLAN.md §13).

- ``search.list`` has its own daily allowance (default 100 calls/day).
- Other endpoints share the general pool (default 10,000 units/day, 1 unit per call).
- Quota days roll over at midnight Pacific Time (America/Los_Angeles).
"""

from __future__ import annotations

from datetime import datetime, time, timedelta, timezone
from typing import Any
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.database.models import ApiUsage, Market
from backend.services.settings_service import get_int
from backend.settings.config import settings as env_settings

PACIFIC = ZoneInfo("America/Los_Angeles")
WARN_LEVELS = (0.7, 0.9)


class QuotaExceeded(RuntimeError):
    def __init__(self, message: str, kind: str = "search") -> None:
        super().__init__(message)
        self.kind = kind


def quota_day(now: datetime | None = None) -> str:
    now = now or datetime.now(timezone.utc)
    return now.astimezone(PACIFIC).date().isoformat()


def next_reset(now: datetime | None = None) -> datetime:
    now = now or datetime.now(timezone.utc)
    pt_now = now.astimezone(PACIFIC)
    tomorrow = pt_now.date() + timedelta(days=1)
    return datetime.combine(tomorrow, time(0, 0), tzinfo=PACIFIC)


def limits(db: Session) -> tuple[int, int, int]:
    search_limit = get_int(db, "search_quota_daily_limit", env_settings.SEARCH_QUOTA_DAILY_LIMIT)
    general_limit = get_int(db, "general_quota_daily_limit", env_settings.GENERAL_QUOTA_DAILY_LIMIT)
    reserve = get_int(db, "search_quota_reserve_buffer", env_settings.SEARCH_QUOTA_RESERVE_BUFFER)
    return search_limit, general_limit, reserve


def usage_today(db: Session, now: datetime | None = None) -> tuple[int, int]:
    day = quota_day(now)
    search_used, units_used = db.execute(
        select(
            func.coalesce(func.sum(ApiUsage.search_calls_used), 0),
            func.coalesce(func.sum(ApiUsage.general_units_used), 0),
        ).where(ApiUsage.quota_date_pt == day)
    ).one()
    return int(search_used), int(units_used)


def _level(ratio: float) -> str:
    if ratio >= 1:
        return "exhausted"
    if ratio >= WARN_LEVELS[1]:
        return "warn90"
    if ratio >= WARN_LEVELS[0]:
        return "warn70"
    return "ok"


def quota_status(db: Session, local_tz: str = "Asia/Ho_Chi_Minh", now: datetime | None = None) -> dict[str, Any]:
    now = now or datetime.now(timezone.utc)
    search_limit, general_limit, reserve = limits(db)
    search_used, units_used = usage_today(db, now)
    reset_pt = next_reset(now)
    try:
        local_zone = ZoneInfo(local_tz)
    except Exception:  # noqa: BLE001 - invalid tz names fall back to Vietnam time
        local_zone = ZoneInfo("Asia/Ho_Chi_Minh")
    day = quota_day(now)
    per_market_rows = db.execute(
        select(ApiUsage.market_code, func.sum(ApiUsage.search_calls_used))
        .where(ApiUsage.quota_date_pt == day)
        .group_by(ApiUsage.market_code)
    ).all()
    used_by_market = {code: int(total or 0) for code, total in per_market_rows}
    markets = [
        {
            "market_code": m.code,
            "name": m.name,
            "allocation": m.daily_search_allocation,
            "used": used_by_market.get(m.code, 0),
        }
        for m in db.scalars(select(Market).order_by(Market.code)).all()
    ]
    search_ratio = search_used / search_limit if search_limit else 1
    general_ratio = units_used / general_limit if general_limit else 1
    return {
        "quota_day_pt": day,
        "search": {
            "used": search_used,
            "limit": search_limit,
            "remaining": max(search_limit - search_used, 0),
            "ratio": round(search_ratio, 4),
            "level": _level(search_ratio),
            "reserve_buffer": reserve,
            "background_jobs_paused": search_used >= max(search_limit - reserve, 0),
        },
        "general": {
            "used": units_used,
            "limit": general_limit,
            "remaining": max(general_limit - units_used, 0),
            "ratio": round(general_ratio, 4),
            "level": _level(general_ratio),
        },
        "markets": markets,
        "reset_at_pt": reset_pt.isoformat(),
        "reset_at_local": reset_pt.astimezone(local_zone).isoformat(),
        "local_timezone": str(local_zone),
    }


def ensure_search_allowed(db: Session, background: bool = False, now: datetime | None = None) -> None:
    search_limit, _general, reserve = limits(db)
    used, _units = usage_today(db, now)
    if used >= search_limit:
        raise QuotaExceeded(
            f"Đã dùng hết {search_limit} lượt tìm kiếm YouTube hôm nay. Bạn vẫn xem được dữ liệu đã lưu; hạn mức đặt lại lúc 00:00 giờ Thái Bình Dương.",
            "search",
        )
    if background and used >= search_limit - reserve:
        raise QuotaExceeded("Tác vụ nền tạm dừng để giữ lượt tìm kiếm dự phòng.", "search_reserve")


def ensure_units_allowed(db: Session, units: int, now: datetime | None = None) -> None:
    _search, general_limit, _reserve = limits(db)
    _used, used_units = usage_today(db, now)
    if used_units + units > general_limit:
        raise QuotaExceeded("Đã hết hạn mức đơn vị chung của YouTube Data API hôm nay.", "general")


def record_usage(
    db: Session,
    endpoint: str,
    search_calls: int = 0,
    units: int = 0,
    market_code: str = "US",
    query_context: str = "",
    now: datetime | None = None,
) -> None:
    db.add(
        ApiUsage(
            quota_date_pt=quota_day(now),
            endpoint_name=endpoint,
            search_calls_used=search_calls,
            general_units_used=units,
            market_code=market_code,
            query_context=query_context[:255],
        )
    )
    db.flush()
