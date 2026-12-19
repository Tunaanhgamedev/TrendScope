from __future__ import annotations

from sqlalchemy import inspect
from sqlalchemy.orm import sessionmaker

from backend.database.connection import Base, build_engine
from backend.database.seed import seed_initial_data

EXPECTED_17_TABLES = {
    "markets",
    "keywords",
    "trend_imports",
    "trend_values",
    "niches",
    "niche_edges",
    "niche_keywords",
    "youtube_search_cache",
    "video_cache",
    "channel_cache",
    "research_boards",
    "research_notes",
    "saved_items",
    "video_ideas",
    "api_usage",
    "job_history",
    "settings",
}


def test_all_17_tables_and_idempotent_seed() -> None:
    eng = build_engine("sqlite:///:memory:")
    Base.metadata.create_all(bind=eng)
    inspector = inspect(eng)
    actual_tables = set(inspector.get_table_names())
    assert EXPECTED_17_TABLES.issubset(actual_tables)
    assert len(EXPECTED_17_TABLES) == 17

    SessionTesting = sessionmaker(bind=eng, autoflush=False, autocommit=False)
    with SessionTesting() as db:
        first_counts = seed_initial_data(db)
        second_counts = seed_initial_data(db)
        assert first_counts == second_counts
        assert first_counts["markets"] == 3
        assert first_counts["niches"] >= 15
        assert first_counts["channels"] >= 4
        assert first_counts["videos"] >= 10
