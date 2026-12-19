"""End-to-end FastAPI acceptance tests covering T01–T16 and PDF 36-page rules."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

from backend.database.connection import Base, build_engine, get_db
from backend.database.seed import seed_initial_data
from backend.main import create_app
from backend.services.settings_service import clear_session_api_key
from backend.services.trends_import_service import SAMPLE_DIR, load_sample_trends


@pytest.fixture()
def client(tmp_path: Path):
    clear_session_api_key()
    db_file = tmp_path / "test_trendscope.db"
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
        yield c, db_file
    clear_session_api_key()
    eng.dispose()


def test_dashboard_and_8_domains_tree(client) -> None:
    c, _ = client
    dash = c.get("/api/dashboard?market=US&timeframe=7d&data_mode=demo")
    assert dash.status_code == 200
    body = dash.json()
    assert body["kpis"]["total_keywords"] >= 10
    assert body["kpis"]["breakout_keywords"] >= 2
    assert len(body["chart_series"]) >= 3

    tree = c.get("/api/niches/tree?market=US")
    assert tree.status_code == 200
    domain_names = {d["name"] for d in tree.json()["domains"]}
    assert {
        "Công nghệ",
        "Ẩm thực",
        "Giải trí",
        "Lối sống",
        "Du lịch",
        "Giáo dục",
        "Trò chơi",
        "Thiên nhiên",
    } <= domain_names


def test_pdf_p19_feasibility_worked_example_68_points(client) -> None:
    c, _ = client
    niches = c.get("/api/niches").json()["items"]
    cat_niche = next(n for n in niches if n["slug"] == "ai-cat-stories")
    resp = c.put(
        f"/api/niches/{cat_niche['id']}/feasibility",
        json={
            "scores": {
                "cost": 3,
                "skill": 4,
                "differentiation": 3,
                "volume_30": 4,
                "production_time": 3,
                "rights_control": 3,
            },
            "note": "Thử 3 tập ngắn, cùng nhân vật và 3 tình huống khác nhau.",
            "collection_name": "Kể chuyện bằng hình ảnh",
            "research_status": "reviewing",
        },
    )
    assert resp.status_code == 200
    assert resp.json()["feasibility_total"] == 68.0


def test_same_group_compare_allowed_and_cross_group_blocked(client) -> None:
    c, _ = client
    us_items = c.get("/api/trends?market=US&data_mode=demo").json()["items"]
    with_series = [it for it in us_items if it["sparkline"]]
    assert len(with_series) >= 2

    ok = c.post(
        "/api/keywords/compare",
        json={
            "keyword_ids": [with_series[0]["keyword_id"], with_series[1]["keyword_id"]],
            "market_code": "US",
            "data_mode": "demo",
        },
    )
    assert ok.status_code == 200
    assert len(ok.json()["series"]) == 2

    # Upload a second independent timeline file in live mode and upload another independent timeline file
    csv_a = (
        "Category: All categories\n\nDay,Alpha Topic: (United States)\n"
        "2026-12-10,40\n2026-12-11,50\n2026-12-12,60\n2026-12-13,70\n2026-12-14,80\n2026-12-15,100\n"
    ).encode("utf-8")
    csv_b = (
        "Category: All categories\n\nDay,Beta Topic: (United States)\n"
        "2026-12-10,30\n2026-12-11,45\n2026-12-12,55\n2026-12-13,65\n2026-12-14,85\n2026-12-15,100\n"
    ).encode("utf-8")
    c.post("/api/trends/import", data={"market_code": "US"}, files=[("files", ("a.csv", csv_a, "text/csv"))])
    c.post("/api/trends/import", data={"market_code": "US"}, files=[("files", ("b.csv", csv_b, "text/csv"))])

    live_items = c.get("/api/trends?market=US&data_mode=live").json()["items"]
    id_a = next(it["keyword_id"] for it in live_items if it["keyword"] == "Alpha Topic")
    id_b = next(it["keyword_id"] for it in live_items if it["keyword"] == "Beta Topic")

    blocked = c.post(
        "/api/keywords/compare",
        json={"keyword_ids": [id_a, id_b], "market_code": "US", "data_mode": "live"},
    )
    assert blocked.status_code == 400
    assert "độc lập" in blocked.json()["detail"]


def test_t15_advanced_ranking_returns_403_and_three_market_compare(client) -> None:
    c, _ = client
    gated = c.get("/api/youtube/advanced-ranking")
    assert gated.status_code == 403

    cmp_resp = c.get("/api/markets/compare?topic_slug=ai-cat-stories&data_mode=demo")
    assert cmp_resp.status_code == 200
    cols = {col["market_code"]: col for col in cmp_resp.json()["columns"]}
    assert set(cols.keys()) == {"US", "VN", "JP"}
    assert cols["JP"]["matched"] is True


def test_t16_and_pdf_safe_backup_restore_and_restart_persistence(client) -> None:
    c, db_file = client
    # Consent is required when setting API key
    no_consent = c.post("/api/settings/youtube-key", json={"api_key": "AIzaSecret999999", "consent": False})
    assert no_consent.status_code == 400

    with_consent = c.post("/api/settings/youtube-key", json={"api_key": "AIzaSecret999999", "consent": True})
    assert with_consent.status_code == 200
    assert "AIzaSecret999999" not in json.dumps(with_consent.json())

    # Create a personal research note & export backup JSON
    c.post(
        "/api/notes",
        json={
            "target_type": "channel",
            "target_id": "UC_CUSTOM_REF",
            "title": "Ghi chú gốc của người dùng",
            "freeform_body": "Phiên bản 1 trong bản sao lưu",
        },
    )

    backup_resp = c.get("/api/backup/export")
    assert backup_resp.status_code == 200
    backup_raw = backup_resp.content
    backup_text = backup_raw.decode("utf-8")
    # Must NEVER contain secret API key or YouTube cache
    assert "AIzaSecret999999" not in backup_text
    backup_json = json.loads(backup_text)
    assert "video_cache" not in backup_json
    assert "channel_cache" not in backup_json

    # User edits note locally to Version 2, then restores old backup -> must NOT overwrite Version 2 or duplicate!
    c.post(
        "/api/notes",
        json={
            "target_type": "channel",
            "target_id": "UC_CUSTOM_REF",
            "title": "Ghi chú đã chỉnh sửa",
            "freeform_body": "Phiên bản 2 đã cập nhật",
        },
    )
    restore_resp = c.post(
        "/api/backup/import",
        files={"file": ("backup.json", backup_raw, "application/json")},
    )
    assert restore_resp.status_code == 200

    # Simulate application restart by opening a brand-new engine & TestClient against the same SQLite file (T16)
    eng2 = build_engine(f"sqlite:///{db_file.as_posix()}")
    Session2 = sessionmaker(bind=eng2, autoflush=False, autocommit=False)
    app2 = create_app(enable_lifespan=False)

    def _override_db2():
        s = Session2()
        try:
            yield s
        finally:
            s.close()

    app2.dependency_overrides[get_db] = _override_db2
    with TestClient(app2) as c2:
        notes = c2.get("/api/notes?target_type=channel&target_id=UC_CUSTOM_REF").json()["items"]
        assert len(notes) == 1
        assert notes[0]["freeform_body"] == "Phiên bản 2 đã cập nhật"

        csv_export = c2.get("/api/saved-items/export.csv")
        assert csv_export.status_code == 200
        xlsx_export = c2.get("/api/saved-items/export.xlsx")
        assert xlsx_export.status_code == 200

        # Verify packaged React SPA fallback when frontend/dist exists
        root_html = c2.get("/")
        assert root_html.status_code == 200
        assert "TrendScope" in root_html.text
    eng2.dispose()
