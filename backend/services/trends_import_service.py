"""Import Google Trends CSV files into SQLite (dedup by SHA-256, market isolation)."""

from __future__ import annotations

from pathlib import Path
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.connectors.trends_csv_parser import (
    MARKET_LANG,
    TrendsCsvError,
    detect_language,
    parse_trends_csv,
    sha256_bytes,
)
from backend.database.models import Market, TrendImport, TrendValue
from backend.database.seed import get_or_create_keyword
from backend.services.alerts_service import evaluate_import_alerts
from backend.settings.config import PROJECT_ROOT

SAMPLE_DIR = PROJECT_ROOT / "data" / "samples"
SAMPLE_FILES: list[tuple[str, str]] = [
    ("us_related_queries_youtube.csv", "US"),
    ("us_multi_timeline_youtube.csv", "US"),
    ("vn_related_queries_youtube.csv", "VN"),
    ("vn_multi_timeline_youtube.csv", "VN"),
    ("jp_related_queries_youtube.csv", "JP"),
    ("jp_multi_timeline_youtube.csv", "JP"),
]


def import_trends_file(
    db: Session,
    content: bytes,
    filename: str,
    market_code: str | None,
    timeframe: str | None = None,
    csv_type: str | None = None,
    property_name: str = "YouTube Search",
    source_label: str = "user_upload",
) -> dict[str, object]:
    file_hash = sha256_bytes(content)
    existing = db.scalar(select(TrendImport).where(TrendImport.file_hash_sha256 == file_hash))
    if existing:
        return {
            "status": "duplicate",
            "filename": filename,
            "import_id": existing.id,
            "csv_type": existing.csv_type,
            "market_code": existing.market_code,
            "message": f"File này đã được nhập trước đó (lần nhập #{existing.id}). Không tạo dữ liệu trùng.",
            "rows_inserted": 0,
            "warnings": [],
        }

    try:
        parsed = parse_trends_csv(content, filename, csv_type)
    except TrendsCsvError as exc:
        return {"status": "error", "filename": filename, "message": str(exc), "rows_inserted": 0, "warnings": []}

    warnings: list[str] = []
    market = (market_code or parsed.detected_market or "").upper() or None
    if market is None:
        return {
            "status": "error",
            "filename": filename,
            "message": "Không xác định được thị trường. Hãy chọn Việt Nam, Mỹ hoặc Nhật Bản trước khi nhập.",
            "rows_inserted": 0,
            "warnings": [],
        }
    if not db.get(Market, market):
        return {"status": "error", "filename": filename, "message": f"Thị trường {market} không được hỗ trợ.", "rows_inserted": 0, "warnings": []}
    if parsed.detected_market and parsed.detected_market != market:
        warnings.append(
            f"Tiêu đề file gợi ý thị trường {parsed.detected_market} nhưng bạn đã chọn {market}. Dữ liệu được lưu vào {market}."
        )

    effective_timeframe = parsed.timeframe or timeframe or "30d"
    group = f"{market}:{parsed.csv_type}:{file_hash[:12]}"
    trend_import = TrendImport(
        filename=filename,
        file_hash_sha256=file_hash,
        csv_type=parsed.csv_type,
        market_code=market,
        property_name=property_name,
        timeframe=effective_timeframe,
        category=parsed.category,
        comparison_group=group,
        row_count=len(parsed.records),
        period_start=parsed.period_start,
        period_end=parsed.period_end,
        source_label=source_label,
    )
    db.add(trend_import)
    db.flush()

    default_lang = MARKET_LANG.get(market, "en")
    kw_source = "trends_topic" if parsed.csv_type == "relatedTopics" else (
        "demo_sample" if source_label == "demo_sample" else "trends_csv"
    )
    keyword_cache: dict[str, int] = {}
    breakout_count = 0
    for rec in parsed.records:
        if rec.keyword not in keyword_cache:
            kw = get_or_create_keyword(
                db,
                rec.keyword,
                detect_language(rec.keyword, default_lang),
                market_code=market,
                source=kw_source,
            )
            keyword_cache[rec.keyword] = kw.id
        breakout_count += int(rec.is_breakout)
        db.add(
            TrendValue(
                import_id=trend_import.id,
                keyword_id=keyword_cache[rec.keyword],
                market_code=market,
                property_name=property_name,
                record_type=rec.record_type,
                timeframe=effective_timeframe,
                period_start=parsed.period_start,
                period_end=parsed.period_end,
                point_date=rec.point_date,
                interest_index=rec.interest_index,
                growth_percent=rec.growth_percent,
                is_breakout=rec.is_breakout,
                raw_growth_label=rec.raw_growth_label,
                region_name=rec.region_name,
                comparison_group=group,
            )
        )
    db.commit()
    alerts_created = (
        evaluate_import_alerts(db, trend_import.id)
        if source_label != "demo_sample"
        else []
    )
    return {
        "status": "imported",
        "filename": filename,
        "import_id": trend_import.id,
        "csv_type": parsed.csv_type,
        "encoding": parsed.encoding,
        "market_code": market,
        "timeframe": effective_timeframe,
        "comparison_group": group,
        "rows_inserted": len(parsed.records),
        "keywords_count": len(keyword_cache),
        "breakout_count": breakout_count,
        "alerts_triggered": len(alerts_created),
        "keywords_preview": parsed.keywords[:8],
        "warnings": warnings,
        "message": f"Đã nhập {len(parsed.records)} dòng ({parsed.csv_type}) cho thị trường {market}.",
    }


def load_sample_trends(db: Session, sample_dir: Path | None = None) -> list[dict[str, object]]:
    base = sample_dir or SAMPLE_DIR
    results: list[dict[str, object]] = []
    for name, market in SAMPLE_FILES:
        path = base / name
        if not path.exists():
            continue
        results.append(
            import_trends_file(
                db,
                path.read_bytes(),
                f"[Dữ liệu mẫu] {name}",
                market,
                source_label="demo_sample",
            )
        )
    return results
