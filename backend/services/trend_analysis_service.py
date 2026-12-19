"""Keyword-level trend analytics built from imported Google Trends data only."""

from __future__ import annotations

from collections import defaultdict
from datetime import date
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.analysis.trend_score import combine, growth_component, series_components
from backend.database.models import Keyword, Niche, NicheKeyword, TrendImport, TrendValue


def _latest_import_per_keyword(rows: list[TrendValue]) -> dict[int, int]:
    latest: dict[int, int] = {}
    for row in rows:
        current = latest.get(row.keyword_id)
        if current is None or row.import_id > current:
            latest[row.keyword_id] = row.import_id
    return latest


def keyword_trend_table(
    db: Session,
    market_code: str,
    today: date | None = None,
    search: str | None = None,
    data_mode: str | None = None,
) -> list[dict[str, Any]]:
    today = today or date.today()
    imp_stmt = select(TrendImport).where(TrendImport.market_code == market_code)
    if data_mode == "demo":
        imp_stmt = imp_stmt.where(TrendImport.source_label == "demo_sample")
    elif data_mode == "live":
        imp_stmt = imp_stmt.where(TrendImport.source_label != "demo_sample")
    imports = {imp.id: imp for imp in db.scalars(imp_stmt).all()}
    if not imports:
        return []

    rows = list(
        db.scalars(
            select(TrendValue).where(
                TrendValue.market_code == market_code,
                TrendValue.import_id.in_(imports.keys()),
            )
        ).all()
    )
    if not rows:
        return []
    keywords = {
        kw.id: kw
        for kw in db.scalars(
            select(Keyword).where(Keyword.id.in_({r.keyword_id for r in rows}))
        ).all()
    }

    rising = [r for r in rows if r.record_type == "rising"]
    top = [r for r in rows if r.record_type in {"top", "custom"}]
    series_rows = [r for r in rows if r.record_type == "timeseries"]

    # G — percentile rank inside each rising import, keep the latest import per keyword.
    g_by_import: dict[int, dict[int, float]] = {}
    rising_by_import: dict[int, dict[int, tuple[float | None, bool]]] = defaultdict(dict)
    for r in rising:
        rising_by_import[r.import_id][r.keyword_id] = (r.growth_percent, r.is_breakout)
    for imp_id, data in rising_by_import.items():
        g_by_import[imp_id] = growth_component(data)  # type: ignore[assignment]
    latest_rising = _latest_import_per_keyword(rising)
    rising_lookup = {(r.import_id, r.keyword_id): r for r in rising}

    # I, P, M — computed inside each timeline export.
    series_by_import: dict[int, dict[int, list[tuple[date, float]]]] = defaultdict(lambda: defaultdict(list))
    for r in series_rows:
        if r.point_date and r.interest_index is not None:
            series_by_import[r.import_id][r.keyword_id].append(
                (date.fromisoformat(r.point_date[:10]), float(r.interest_index))
            )
    comps_by_import = {
        imp_id: series_components(data, today) for imp_id, data in series_by_import.items()
    }
    latest_series = _latest_import_per_keyword(series_rows)

    latest_top = _latest_import_per_keyword(top)
    top_lookup = {(r.import_id, r.keyword_id): r for r in top}

    niche_links: dict[int, list[dict[str, Any]]] = defaultdict(list)
    for link, niche in db.execute(
        select(NicheKeyword, Niche).join(Niche, Niche.id == NicheKeyword.niche_id).where(
            NicheKeyword.keyword_id.in_(keywords.keys())
        )
    ).all():
        niche_links[link.keyword_id].append({"id": niche.id, "name": niche.name, "slug": niche.slug})

    needle = search.strip().lower() if search else None
    table: list[dict[str, Any]] = []
    for kw_id, kw in keywords.items():
        if needle and needle not in kw.normalized_text:
            continue
        g = i = p = m = None
        growth = breakout = label = None
        sources: list[dict[str, Any]] = []
        if kw_id in latest_rising:
            imp_id = latest_rising[kw_id]
            g = g_by_import[imp_id].get(kw_id)
            rec = rising_lookup[(imp_id, kw_id)]
            growth, breakout, label = rec.growth_percent, rec.is_breakout, rec.raw_growth_label
            sources.append(_source(imports.get(imp_id)))
        sparkline: list[dict[str, Any]] = []
        if kw_id in latest_series:
            imp_id = latest_series[kw_id]
            comps = comps_by_import[imp_id].get(kw_id, {})
            i, p, m = comps.get("I"), comps.get("P"), comps.get("M")
            pts = sorted(series_by_import[imp_id][kw_id])
            sparkline = [{"date": d.isoformat(), "value": v} for d, v in pts]
            sources.append(_source(imports.get(imp_id)))
        top_index = None
        if kw_id in latest_top:
            imp_id = latest_top[kw_id]
            top_index = top_lookup[(imp_id, kw_id)].interest_index
            if not any(s and s["import_id"] == imp_id for s in sources):
                sources.append(_source(imports.get(imp_id)))
        score = combine(g, i, p, m).as_dict()
        series_group = (
            imports[latest_series[kw_id]].comparison_group
            if kw_id in latest_series and latest_series[kw_id] in imports
            else None
        )
        primary_niche = niche_links.get(kw_id, [None])[0]
        category_label = (
            primary_niche["name"]
            if primary_niche
            else (kw.category if kw.category and kw.category != "general" else "Khám phá chung")
        )
        table.append(
            {
                "keyword_id": kw_id,
                "keyword": kw.original_text,
                "category": category_label,
                "language": kw.language,
                "market_code": market_code,
                "growth_percent": growth,
                "is_breakout": bool(breakout),
                "raw_growth_label": label,
                "top_index": top_index,
                "sparkline": sparkline,
                "series_comparison_group": series_group,
                "trend": score,
                "niches": niche_links.get(kw_id, []),
                "sources": [s for s in sources if s],
                "source_label": "demo_sample"
                if all(s and s["source_label"] == "demo_sample" for s in sources if s)
                else "user_upload",
            }
        )

    def sort_key(item: dict[str, Any]) -> tuple[float, float, float]:
        score = item["trend"]["score"]
        g = item["trend"]["components"]["G"]
        return (
            score if score is not None else -1.0,
            g if g is not None else -1.0,
            item["top_index"] or 0.0,
        )

    table.sort(key=sort_key, reverse=True)
    return table


def _source(imp: TrendImport | None) -> dict[str, Any] | None:
    if imp is None:
        return None
    return {
        "import_id": imp.id,
        "filename": imp.filename,
        "csv_type": imp.csv_type,
        "timeframe": imp.timeframe,
        "comparison_group": imp.comparison_group,
        "imported_at": imp.imported_at.isoformat() if imp.imported_at else None,
        "source_label": imp.source_label,
        "source": "Google Trends CSV",
    }
