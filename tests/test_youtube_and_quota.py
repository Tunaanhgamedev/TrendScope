"""Acceptance tests T05–T14 for YouTube API integration, Quota Manager & 30-day retention."""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone

import httpx
import pytest

from backend.database.models import ResearchNote, SavedItem, VideoCache
from backend.scheduler.retention_jobs import purge_expired_youtube_cache
from backend.services.quota_manager import quota_status, record_usage
from backend.services.settings_service import (
    clear_session_api_key,
    disconnect_youtube_and_purge_cache,
    set_session_api_key,
    set_setting,
)
from backend.services.youtube_service import (
    get_or_fetch_channel_profile,
    search_youtube_videos,
    update_video_confirmed_format,
)


@pytest.fixture(autouse=True)
def _clean_session_key() -> None:
    clear_session_api_key()
    yield
    clear_session_api_key()


def _mock_youtube_transport(
    hidden_sub: bool = False,
    omit_deleted_video: bool = False,
    fail_network: bool = False,
) -> httpx.MockTransport:
    def handler(request: httpx.Request) -> httpx.Response:
        if fail_network:
            raise httpx.ConnectError("Simulated offline network", request=request)
        path = request.url.path
        params = dict(request.url.params)
        if path.endswith("/search"):
            q = params.get("q", "")
            region = params.get("regionCode", "US")
            if "no_such_keyword_xyz" in q:
                return httpx.Response(200, json={"items": []})
            vid_ids = [f"v_{region.lower()}_1"]
            if omit_deleted_video:
                vid_ids.append("v_deleted_999")
            return httpx.Response(
                200,
                json={"items": [{"id": {"videoId": vid}} for vid in vid_ids]},
            )
        if path.endswith("/videos"):
            req_ids = [i for i in params.get("id", "").split(",") if i and i != "v_deleted_999"]
            items = [
                {
                    "id": vid,
                    "snippet": {
                        "channelId": "UC_LIVE_TEST_01",
                        "channelTitle": "Studio Luna Live",
                        "title": f"Video {vid} (2-min horizontal)",
                        "description": "Test description",
                        "publishedAt": "2026-12-15T10:00:00Z",
                        "thumbnails": {"high": {"url": "https://img.example/1.jpg", "width": 1280, "height": 720}},
                    },
                    "contentDetails": {"duration": "PT2M05S"},
                    "statistics": {"viewCount": "250000", "likeCount": "9200", "commentCount": "310"},
                    "status": {"privacyStatus": "public"},
                }
                for vid in req_ids
            ]
            return httpx.Response(200, json={"items": items})
        if path.endswith("/channels"):
            return httpx.Response(
                200,
                json={
                    "items": [
                        {
                            "id": "UC_LIVE_TEST_01",
                            "snippet": {
                                "title": "Studio Luna Live",
                                "customUrl": "@studiolunalive",
                                "description": "Channel for testing",
                                "country": "US",
                                "thumbnails": {"high": {"url": "https://img.example/ch.jpg"}},
                            },
                            "contentDetails": {"relatedPlaylists": {"uploads": "UU_LIVE_TEST_01"}},
                            "statistics": {
                                "hiddenSubscriberCount": hidden_sub,
                                **({} if hidden_sub else {"subscriberCount": "584000"}),
                                "viewCount": "83260000",
                                "videoCount": "234",
                            },
                        }
                    ]
                },
            )
        if path.endswith("/playlistItems"):
            return httpx.Response(
                200,
                json={
                    "items": [
                        {"contentDetails": {"videoId": "v_upload_01"}},
                        {"contentDetails": {"videoId": "v_deleted_999"}},
                    ]
                },
            )
        return httpx.Response(404, json={"error": {"message": "Unknown endpoint"}})

    return httpx.MockTransport(handler)


def test_t05_empty_search_returns_clear_message(db) -> None:
    set_setting(db, "data_mode", "live")
    set_session_api_key("AIzaSyTestKey123456", consent=True)
    res = search_youtube_videos(
        db, "no_such_keyword_xyz", market_code="US", transport=_mock_youtube_transport()
    )
    assert res["videos"] == []
    assert "Không tìm thấy" in res["message"]


def test_t06_t07_video_to_channel_and_uploads(db) -> None:
    set_setting(db, "data_mode", "live")
    set_session_api_key("AIzaSyTestKey123456", consent=True)
    transport = _mock_youtube_transport()
    res = search_youtube_videos(db, "AI Cat Story", market_code="US", transport=transport)
    assert len(res["videos"]) == 1
    cid = res["videos"][0]["channel_id"]
    assert cid == "UC_LIVE_TEST_01"

    # Open channel profile & recent uploads (T06 + T07)
    # Advance time past 30-min refresh so uploads playlist is fetched via playlistItems.list
    future = datetime.now(timezone.utc) + timedelta(minutes=31)
    profile = get_or_fetch_channel_profile(
        db, "@studiolunalive", include_uploads=True, data_mode="live", transport=transport, now=future
    )
    assert profile is not None
    assert profile["channel"]["channel_id"] == "UC_LIVE_TEST_01"
    assert [u["video_id"] for u in profile["uploads"]] == ["v_upload_01"]


def test_t08_hidden_subscriber_channel(db) -> None:
    set_setting(db, "data_mode", "live")
    set_session_api_key("AIzaSyTestKey123456", consent=True)
    transport = _mock_youtube_transport(hidden_sub=True)
    res = search_youtube_videos(db, "mystery", market_code="US", transport=transport)
    ch = res["channels"][0]
    assert ch["hidden_subscriber_count"] is True
    assert ch["subscriber_count"] is None
    assert "ẩn" in ch["subscriber_label"].lower()


def test_t09_deleted_or_private_video_handled_safely(db) -> None:
    set_setting(db, "data_mode", "live")
    set_session_api_key("AIzaSyTestKey123456", consent=True)
    now = datetime.now(timezone.utc)
    # Seed a previously cached video that later became private/deleted
    db.add(
        VideoCache(
            video_id="v_deleted_999",
            channel_id="UC_LIVE_TEST_01",
            title="Old public video",
            availability_status="available",
            source_mode="youtube_api",
            fetched_at=now,
            refresh_at=now,
            expires_at=now + timedelta(days=10),
        )
    )
    db.commit()

    res = search_youtube_videos(
        db, "AI Cat", market_code="US", transport=_mock_youtube_transport(omit_deleted_video=True)
    )
    returned_ids = [v["video_id"] for v in res["videos"]]
    assert "v_deleted_999" not in returned_ids
    assert db.get(VideoCache, "v_deleted_999").availability_status == "unavailable_or_private"


def test_t10_t11_quota_exhausted_and_offline_keep_valid_data(db) -> None:
    set_setting(db, "data_mode", "live")
    set_session_api_key("AIzaSyTestKey123456", consent=True)
    t0 = datetime(2026, 12, 19, 12, 0, tzinfo=timezone.utc)

    # Initial live search populates valid cache
    first = search_youtube_videos(
        db, "AI Cat Story", market_code="US", transport=_mock_youtube_transport(), now=t0
    )
    assert len(first["videos"]) == 1

    # Simulate offline network after 40 minutes (T11): still serves valid cached search + personal notes exist
    offline = search_youtube_videos(
        db,
        "AI Cat Story",
        market_code="US",
        transport=_mock_youtube_transport(fail_network=True),
        now=t0 + timedelta(minutes=40),
    )
    assert len(offline["videos"]) == 1
    assert offline["cached"] is True
    assert db.query(ResearchNote).count() >= 1
    assert db.query(SavedItem).count() >= 1

    # Exhaust remaining search quota to 100/100 (T10)
    record_usage(db, "search.list", search_calls=100, market_code="US", now=t0 + timedelta(minutes=45))
    db.commit()
    status = quota_status(db, now=t0 + timedelta(minutes=45))
    assert status["search"]["level"] == "exhausted"

    # New uncached query is blocked without calling remote API
    blocked = search_youtube_videos(
        db, "brand new query", market_code="US", transport=_mock_youtube_transport(), now=t0 + timedelta(minutes=46)
    )
    assert blocked["source_mode"] == "quota_exhausted"
    assert blocked["videos"] == []

    # Previously cached valid query is STILL readable even at 100/100 quota!
    still_readable = search_youtube_videos(
        db, "AI Cat Story", market_code="US", transport=_mock_youtube_transport(), now=t0 + timedelta(minutes=46)
    )
    assert len(still_readable["videos"]) == 1


def test_t12_two_minute_landscape_not_auto_shorts_and_manual_label_kept(db) -> None:
    set_setting(db, "data_mode", "live")
    set_session_api_key("AIzaSyTestKey123456", consent=True)
    t0 = datetime(2026, 12, 19, 12, 0, tzinfo=timezone.utc)
    res = search_youtube_videos(
        db, "AI Cat", market_code="US", transport=_mock_youtube_transport(), now=t0
    )
    vid = res["videos"][0]
    assert vid["duration_seconds"] == 125
    assert vid["aspect_hint"] == "landscape"
    assert vid["confirmed_format"] == "unconfirmed"

    # User manually confirms as long-form; later API refresh must preserve it
    updated = update_video_confirmed_format(db, vid["video_id"], "confirmed_long")
    assert updated["confirmed_format"] == "confirmed_long"

    refreshed = search_youtube_videos(
        db, "AI Cat", market_code="US", transport=_mock_youtube_transport(), now=t0 + timedelta(minutes=35)
    )
    assert refreshed["videos"][0]["confirmed_format"] == "confirmed_long"


def test_t13_market_switch_never_mixes_us_and_jp_caches(db) -> None:
    set_setting(db, "data_mode", "live")
    set_session_api_key("AIzaSyTestKey123456", consent=True)
    transport = _mock_youtube_transport()
    us_res = search_youtube_videos(db, "cat story", market_code="US", transport=transport)
    jp_res = search_youtube_videos(db, "cat story", market_code="JP", transport=transport)
    assert us_res["videos"][0]["video_id"] == "v_us_1"
    assert jp_res["videos"][0]["video_id"] == "v_jp_1"


def test_t14_expired_youtube_cache_purged_and_disconnect_clears_session(db) -> None:
    set_setting(db, "data_mode", "live")
    set_session_api_key("AIzaSyTestKey123456", consent=True)
    t0 = datetime(2026, 11, 1, 12, 0, tzinfo=timezone.utc)
    search_youtube_videos(db, "old query", market_code="US", transport=_mock_youtube_transport(), now=t0)

    # 31 days later, retention purge cleans expired YouTube API cache while keeping demo seeds
    counts = purge_expired_youtube_cache(db, now=t0 + timedelta(days=31))
    assert counts["searches_removed"] == 1
    assert counts["videos_removed"] == 1
    assert counts["channels_removed"] == 1
    assert db.query(VideoCache).filter(VideoCache.source_mode == "demo_seed").count() >= 10

    # Disconnect clears session key and remaining live cache
    search_youtube_videos(db, "fresh query", market_code="US", transport=_mock_youtube_transport())
    cleared = disconnect_youtube_and_purge_cache(db)
    assert cleared["searches_cleared"] >= 1
