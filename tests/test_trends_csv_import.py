"""Acceptance tests T01–T04 + parser edge cases (PLAN.md §19.1)."""

from __future__ import annotations

from datetime import date

from sqlalchemy import func, select

from backend.connectors.trends_csv_parser import (
    parse_growth_cell,
    parse_index_cell,
    parse_trends_csv,
)
from backend.database.models import Keyword, TrendImport, TrendValue
from backend.services.trend_analysis_service import keyword_trend_table
from backend.services.trends_import_service import SAMPLE_DIR, import_trends_file, load_sample_trends


def _sample(name: str) -> bytes:
    return (SAMPLE_DIR / name).read_bytes()


def test_t01_import_us_csv_keywords_and_market(db) -> None:
    result = import_trends_file(db, _sample("us_related_queries_youtube.csv"), "us.csv", "US")
    assert result["status"] == "imported"
    assert result["csv_type"] == "relatedQueries"
    assert result["market_code"] == "US"
    values = db.scalars(select(TrendValue).where(TrendValue.import_id == result["import_id"])).all()
    assert {v.market_code for v in values} == {"US"}
    names = {db.get(Keyword, v.keyword_id).original_text for v in values}
    assert {"AI Cat Story", "AI Video Generator", "Historical Mysteries"} <= names


def test_t02_japanese_csv_without_encoding_errors(db) -> None:
    result = import_trends_file(db, _sample("jp_related_queries_youtube.csv"), "jp.csv", "JP")
    assert result["status"] == "imported"
    texts = {
        db.get(Keyword, v.keyword_id).original_text
        for v in db.scalars(select(TrendValue).where(TrendValue.import_id == result["import_id"]))
    }
    assert "AI猫動画" in texts and "歴史ミステリー" in texts
    assert all("\ufffd" not in t for t in texts)
    jp_kw = db.scalar(select(Keyword).where(Keyword.original_text == "歴史ミステリー"))
    assert jp_kw.language == "ja"


def test_t02_utf16_export_is_decoded(db) -> None:
    content = _sample("jp_related_queries_youtube.csv").decode("utf-8").encode("utf-16")
    parsed = parse_trends_csv(content, "jp16.csv")
    assert parsed.encoding == "utf-16"
    assert "AI猫" in parsed.keywords


def test_t03_same_file_twice_creates_no_duplicates(db) -> None:
    content = _sample("vn_related_queries_youtube.csv")
    first = import_trends_file(db, content, "vn.csv", "VN")
    count_after_first = db.scalar(select(func.count(TrendValue.id)))
    second = import_trends_file(db, content, "vn-copy.csv", "VN")
    assert first["status"] == "imported"
    assert second["status"] == "duplicate"
    assert second["import_id"] == first["import_id"]
    assert db.scalar(select(func.count(TrendValue.id))) == count_after_first
    assert db.scalar(select(func.count(TrendImport.id))) == 1


def test_t04_breakout_keeps_label_without_fake_percent(db) -> None:
    for name, market in [
        ("us_related_queries_youtube.csv", "US"),
        ("vn_related_queries_youtube.csv", "VN"),
        ("jp_related_queries_youtube.csv", "JP"),
    ]:
        import_trends_file(db, _sample(name), name, market)
    breakouts = db.scalars(select(TrendValue).where(TrendValue.is_breakout.is_(True))).all()
    labels = {b.raw_growth_label for b in breakouts}
    assert {"Breakout", "Đột phá", "急上昇"} <= labels
    assert all(b.growth_percent is None for b in breakouts)


def test_growth_cell_variants() -> None:
    assert parse_growth_cell("+1,250%") == (1250.0, False, "+1,250%")
    assert parse_growth_cell("+1.250%") == (1250.0, False, "+1.250%")
    assert parse_growth_cell("-30%") == (-30.0, False, "-30%")
    assert parse_growth_cell("Breakout")[:2] == (None, True)
    assert parse_index_cell("<1") == 0.5
    assert parse_index_cell("") is None


def test_quoted_growth_values_and_topics_detection() -> None:
    content = (
        'Category: All categories\n\nTOP\n"Artificial intelligence - Field of study",100\n\n'
        'RISING\n"Generative AI - Topic","+2,400%"\n"Sora - Software",Breakout\n'
    ).encode("utf-8-sig")
    parsed = parse_trends_csv(content, "relatedEntities.csv")
    assert parsed.csv_type == "relatedTopics"
    rising = {r.keyword: r for r in parsed.records if r.record_type == "rising"}
    assert rising["Generative AI - Topic"].growth_percent == 2400
    assert rising["Sora - Software"].is_breakout


def test_multitimeline_detects_market_and_timeframe() -> None:
    parsed = parse_trends_csv(_sample("us_multi_timeline_youtube.csv"), "multiTimeline.csv")
    assert parsed.csv_type == "multiTimeline"
    assert parsed.detected_market == "US"
    assert parsed.timeframe == "90d"
    assert "AI Cat Story" in parsed.keywords


def test_geo_map_parsing() -> None:
    content = "Category: All categories\n\nRegion,AI Cat Story: (12/1/26 - 12/19/26)\nCalifornia,100\nTexas,84\nWyoming,<1\n"
    parsed = parse_trends_csv(content.encode("utf-8"), "geoMap.csv")
    assert parsed.csv_type == "geoMap"
    regions = {r.region_name: r.interest_index for r in parsed.records}
    assert regions == {"California": 100.0, "Texas": 84.0, "Wyoming": 0.5}


def test_sample_loader_and_trend_table(db) -> None:
    results = load_sample_trends(db)
    assert all(r["status"] == "imported" for r in results)
    table = keyword_trend_table(db, "US", today=date(2026, 12, 19))
    by_kw = {row["keyword"]: row for row in table}
    cat = by_kw["AI Cat Story"]
    assert cat["is_breakout"] is True
    assert cat["trend"]["score"] is not None
    assert len(cat["sparkline"]) == 26
    # Keyword only present in rising queries (no timeline) must stay partial.
    trailer = by_kw["AI Movie Trailer"]
    assert trailer["trend"]["score"] is None
    assert set(trailer["trend"]["missing_components"]) == {"I", "P", "M"}
    # Market isolation (T13): no JP keyword leaks into the US table.
    assert "AI猫動画" not in by_kw
