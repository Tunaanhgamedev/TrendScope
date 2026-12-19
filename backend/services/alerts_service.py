"""Automated Trend Alerts when imported Google Trends CSV rows spike on tracked keywords/niches."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.database.models import Keyword, Niche, NicheKeyword, SavedItem, TrendValue
from backend.services.settings_service import get_setting, set_setting

ALERTS_SETTING_KEY = "trend_alerts_log"
MAX_ALERTS = 50


def evaluate_import_alerts(
    db: Session,
    import_id: int,
    growth_threshold: float = 300.0,
) -> list[dict[str, Any]]:
    """Compare rising rows of a newly imported CSV against user's Saved keywords & niches."""
    rising_rows = list(
        db.scalars(
            select(TrendValue).where(
                TrendValue.import_id == import_id,
                TrendValue.record_type.in_(["rising", "custom"]),
            )
        ).all()
    )
    if not rising_rows:
        return []

    saved_items = list(db.scalars(select(SavedItem)).all())
    tracked_keywords_norm: set[str] = set()
    tracked_niche_ids: set[int] = set()
    for item in saved_items:
        if item.item_type == "keyword":
            tracked_keywords_norm.add(item.label.strip().lower())
            tracked_keywords_norm.add(item.item_id.strip().lower())
        elif item.item_type == "niche" and item.item_id.isdigit():
            tracked_niche_ids.add(int(item.item_id))

    niche_kw_map: dict[int, list[str]] = {}
    if tracked_niche_ids:
        pairs = db.execute(
            select(NicheKeyword.keyword_id, Niche.name)
            .join(Niche, Niche.id == NicheKeyword.niche_id)
            .where(NicheKeyword.niche_id.in_(tracked_niche_ids))
        ).all()
        for kw_id, niche_name in pairs:
            niche_kw_map.setdefault(int(kw_id), []).append(str(niche_name))

    kw_ids = {r.keyword_id for r in rising_rows}
    keywords_by_id = {
        k.id: k for k in db.scalars(select(Keyword).where(Keyword.id.in_(kw_ids))).all()
    }

    existing_alerts: list[dict[str, Any]] = list(get_setting(db, ALERTS_SETTING_KEY, []) or [])
    created: list[dict[str, Any]] = []
    now_iso = datetime.now(timezone.utc).isoformat()

    for row in rising_rows:
        qualifies = row.is_breakout or (
            row.growth_percent is not None and row.growth_percent >= growth_threshold
        )
        if not qualifies:
            continue
        kw = keywords_by_id.get(row.keyword_id)
        if kw is None:
            continue

        matched_niches = niche_kw_map.get(kw.id, [])
        is_direct_kw = kw.normalized_text in tracked_keywords_norm or kw.original_text.lower() in tracked_keywords_norm
        if not is_direct_kw and not matched_niches:
            continue

        reason = (
            f"Từ khóa đang lưu '{kw.original_text}'"
            if is_direct_kw
            else f"Thuộc ngách đang theo dõi: {', '.join(matched_niches)}"
        )
        badge = "Đột phá (Breakout)" if row.is_breakout else f"+{int(row.growth_percent or 0):,}%"
        entry = {
            "id": uuid.uuid4().hex[:10],
            "import_id": import_id,
            "keyword_id": kw.id,
            "keyword": kw.original_text,
            "market_code": row.market_code,
            "is_breakout": bool(row.is_breakout),
            "growth_percent": row.growth_percent,
            "badge": badge,
            "reason": reason,
            "dismissed": False,
            "created_at": now_iso,
        }
        created.append(entry)

    if created:
        merged = (created + existing_alerts)[:MAX_ALERTS]
        set_setting(db, ALERTS_SETTING_KEY, merged)
    return created


def list_alerts(db: Session, market_code: str | None = None) -> dict[str, Any]:
    items: list[dict[str, Any]] = list(get_setting(db, ALERTS_SETTING_KEY, []) or [])
    if market_code and market_code.lower() != "all":
        mkt = market_code.upper()
        items = [a for a in items if a.get("market_code") == mkt]
    unread_count = sum(1 for a in items if not a.get("dismissed", False))
    return {"items": items, "unread_count": unread_count, "total": len(items)}


def dismiss_alert(db: Session, alert_id: str) -> dict[str, Any]:
    items: list[dict[str, Any]] = list(get_setting(db, ALERTS_SETTING_KEY, []) or [])
    found = False
    for a in items:
        if a.get("id") == alert_id:
            a["dismissed"] = True
            found = True
    if found:
        set_setting(db, ALERTS_SETTING_KEY, items)
    return {"dismissed": found, "id": alert_id}


def clear_alerts(db: Session, market_code: str | None = None) -> dict[str, Any]:
    if not market_code or market_code.lower() == "all":
        set_setting(db, ALERTS_SETTING_KEY, [])
        return {"cleared": True}
    items: list[dict[str, Any]] = list(get_setting(db, ALERTS_SETTING_KEY, []) or [])
    kept = [a for a in items if a.get("market_code") != market_code.upper()]
    set_setting(db, ALERTS_SETTING_KEY, kept)
    return {"cleared": True}
