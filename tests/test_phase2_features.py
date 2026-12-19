"""TDD Test Suite for TrendScope Phase 2 Features (Alerts, Chapter 14 AI, Performance Lab)."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

from backend.database.connection import Base, build_engine, get_db
from backend.database.seed import seed_initial_data
from backend.main import create_app
from backend.services.settings_service import clear_session_api_key
from backend.services.trends_import_service import load_sample_trends


@pytest.fixture()
def p2_client(tmp_path: Path):
    clear_session_api_key()
    db_file = tmp_path / "phase2_trendscope.db"
    eng = build_engine(f"sqlite:///{db_file.as_posix()}")
    Base.metadata.create_all(bind=eng)
    TestingSession = sessionmaker(bind=eng, autoflush=False, autocommit=False, expire_on_commit=False)
    with TestingSession() as session:
        seed_initial_data(session)
        load_sample_trends(session)

    app = create_app(enable_lifespan=False)

    def _override_db():
        s = TestingSession()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = _override_db
    with TestClient(app) as c:
        yield c
    clear_session_api_key()
    eng.dispose()


def test_alerts_fire_on_saved_keyword_breakout_and_skip_duplicate_import(p2_client: TestClient) -> None:
    # Track a specific keyword in user's Saved Items
    p2_client.post(
        "/api/saved-items",
        json={
            "item_type": "keyword",
            "item_id": "AI Cat NextGen",
            "label": "AI Cat NextGen",
            "market_code": "US",
            "research_status": "potential",
        },
    )

    csv_bytes = (
        "Category: All categories\n\n"
        "TOP\nAI Cat NextGen,92\nMinor Topic,20\n\n"
        "RISING\nAI Cat NextGen,Breakout\nAI Cat Story,+480%\nMinor Topic,+45%\n"
    ).encode("utf-8")

    # First import triggers alerts for tracked keyword ("AI Cat NextGen") & tracked niche keyword ("AI Cat Story")
    imp1 = p2_client.post(
        "/api/trends/import",
        data={"market_code": "US", "timeframe": "7d"},
        files=[("files", ("rising_us.csv", csv_bytes, "text/csv"))],
    )
    assert imp1.status_code == 200
    assert imp1.json()["imported_files"] == 1

    alerts_resp = p2_client.get("/api/alerts?market=US")
    assert alerts_resp.status_code == 200
    alerts = alerts_resp.json()["items"]
    alerted_keywords = {a["keyword"] for a in alerts}
    assert "AI Cat NextGen" in alerted_keywords
    assert "AI Cat Story" in alerted_keywords
    assert "Minor Topic" not in alerted_keywords
    initial_count = len(alerts)

    # Re-importing the exact same file ("duplicate") must NOT duplicate alerts (Review Focus #2)
    imp2 = p2_client.post(
        "/api/trends/import",
        data={"market_code": "US", "timeframe": "7d"},
        files=[("files", ("rising_us_copy.csv", csv_bytes, "text/csv"))],
    )
    assert imp2.json()["duplicate_files"] == 1
    alerts_after_dup = p2_client.get("/api/alerts?market=US").json()["items"]
    assert len(alerts_after_dup) == initial_count

    # Dismissing an alert marks it read/dismissed
    first_id = alerts_after_dup[0]["id"]
    dis = p2_client.post(f"/api/alerts/{first_id}/dismiss")
    assert dis.status_code == 200
    unread = p2_client.get("/api/alerts?market=US").json()["unread_count"]
    assert unread == initial_count - 1
