"""01. Dashboard endpoint (/api/dashboard) — PLAN.md §5.1 & PDF p.8."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.database.connection import get_db
from backend.database.models import Market, Niche, SavedItem, TrendImport
from backend.services.quota_manager import quota_status
from backend.services.settings_service import get_setting
from backend.services.trend_analysis_service import keyword_trend_table

router = APIRouter(prefix="/api", tags=["dashboard"])


@router.get("/dashboard")
def get_dashboard(
    market: str = Query(default="US"),
    timeframe: str = Query(default="7d"),
    data_mode: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    market_code = market.upper()
    effective_mode = data_mode or str(get_setting(db, "data_mode", "demo"))
    table = keyword_trend_table(db, market_code, data_mode=effective_mode)

    saved_ids_stmt = select(SavedItem.item_id).where(
        SavedItem.market_code == market_code,
        SavedItem.item_type == "keyword",
    )
    saved_keywords = {s.lower() for s in db.scalars(saved_ids_stmt).all()}

    saved_count = int(
        db.scalar(
            select(func.count(SavedItem.id)).where(SavedItem.market_code == market_code)
        )
        or 0
    )

    rising_count = sum(
        1 for row in table if row["is_breakout"] or (row["growth_percent"] is not None and row["growth_percent"] > 0)
    )
    breakout_count = sum(1 for row in table if row["is_breakout"])

    # Pick up to 4 series belonging to the SAME comparison_group so their 0-100 scale is comparable
    group_buckets: dict[str, list[dict[str, Any]]] = {}
    for row in table:
        grp = row.get("series_comparison_group")
        if grp and row["sparkline"]:
            group_buckets.setdefault(grp, []).append(row)

    primary_series_rows: list[dict[str, Any]] = []
    if group_buckets:
        best_group = max(group_buckets.values(), key=len)
        primary_series_rows = best_group[:4]

    chart_series = [
        {
            "keyword_id": row["keyword_id"],
            "name": row["keyword"],
            "comparison_group": row["series_comparison_group"],
            "points": row["sparkline"],
        }
        for row in primary_series_rows
    ]

    # Featured niches panel (PDF p.8 right column)
    level1_niches = {
        n.id: n for n in db.scalars(select(Niche).where(Niche.level == 1).order_by(Niche.id.asc())).all()
    }
    featured_niches: list[dict[str, Any]] = []
    seen_niches: set[int] = set()
    for row in table:
        for linked in row["niches"]:
            nid = int(linked["id"])
            if nid in seen_niches:
                continue
            seen_niches.add(nid)
            featured_niches.append(
                {
                    "niche_id": nid,
                    "niche_name": linked["name"],
                    "niche_slug": linked["slug"],
                    "sample_keyword": row["keyword"],
                    "keyword_id": row["keyword_id"],
                    "is_breakout": row["is_breakout"],
                    "growth_percent": row["growth_percent"],
                    "raw_growth_label": row["raw_growth_label"],
                }
            )
            if len(featured_niches) >= 5:
                break
        if len(featured_niches) >= 5:
            break

    if len(featured_niches) < 5:
        for n in level1_niches.values():
            if n.id not in seen_niches:
                featured_niches.append(
                    {
                        "niche_id": n.id,
                        "niche_name": n.name,
                        "niche_slug": n.slug,
                        "sample_keyword": n.description[:36],
                        "keyword_id": None,
                        "is_breakout": False,
                        "growth_percent": None,
                        "raw_growth_label": None,
                    }
                )
            if len(featured_niches) >= 5:
                break

    imp_stmt = select(TrendImport).where(TrendImport.market_code == market_code)
    if effective_mode == "demo":
        imp_stmt = imp_stmt.where(TrendImport.source_label == "demo_sample")
    else:
        imp_stmt = imp_stmt.where(TrendImport.source_label != "demo_sample")
    latest_imp = db.scalar(imp_stmt.order_by(TrendImport.imported_at.desc()))

    for row in table:
        row["is_saved"] = row["keyword"].lower() in saved_keywords or str(row["keyword_id"]) in saved_keywords

    markets = [
        {
            "code": m.code,
            "name": m.name,
            "language": m.language,
            "default_timezone": m.default_timezone,
        }
        for m in db.scalars(select(Market).order_by(Market.code.asc())).all()
    ]

    return {
        "market_code": market_code,
        "timeframe": timeframe,
        "data_mode": effective_mode,
        "markets": markets,
        "kpis": {
            "total_keywords": len(table),
            "rising_keywords": rising_count,
            "breakout_keywords": breakout_count,
            "saved_count": saved_count,
        },
        "chart_series": chart_series,
        "featured_niches": featured_niches,
        "top_keywords": table[:15],
        "last_trends_import_at": latest_imp.imported_at.isoformat() if latest_imp and latest_imp.imported_at else None,
        "quota": quota_status(db),
    }
