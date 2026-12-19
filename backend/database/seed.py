from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.analysis.feasibility import compute_feasibility
from backend.database.models import (
    AppSetting,
    ChannelCache,
    Keyword,
    Market,
    Niche,
    NicheEdge,
    NicheKeyword,
    ResearchBoard,
    ResearchNote,
    SavedItem,
    VideoCache,
    VideoIdea,
)
from backend.settings.config import settings

LEVEL_LABELS: dict[int, str] = {
    1: "Lĩnh vực",
    2: "Chủ đề",
    3: "Ngách",
    4: "Ngách nhỏ",
    5: "Chủ đề cụ thể",
    6: "Ý tưởng",
}


def normalize_keyword(text: str) -> str:
    return " ".join(text.strip().lower().split())


def get_or_create_keyword(
    db: Session,
    original_text: str,
    language: str,
    market_code: str | None = None,
    source: str = "demo_seed",
    category: str = "general",
) -> Keyword:
    norm = normalize_keyword(original_text)
    existing = db.scalar(
        select(Keyword).where(Keyword.normalized_text == norm, Keyword.language == language)
    )
    if existing:
        return existing
    kw = Keyword(
        original_text=original_text.strip(),
        normalized_text=norm,
        language=language,
        market_code=market_code,
        source=source,
        category=category,
    )
    db.add(kw)
    db.flush()
    return kw


def seed_initial_data(db: Session) -> dict[str, int]:
    """Idempotently populate markets, starter niches, localized keywords, and demo YouTube records."""
    now = datetime.now(timezone.utc)
    expires = now + timedelta(days=settings.YOUTUBE_CACHE_TTL_DAYS)
    refresh = now + timedelta(hours=settings.YOUTUBE_CACHE_REFRESH_HOURS)

    # 1. Markets (Section 8.1 & 13.1)
    market_specs = [
        {
            "code": "VN",
            "name": "Việt Nam",
            "language": "vi",
            "default_timezone": "Asia/Ho_Chi_Minh",
            "available_timezones_json": json.dumps(["Asia/Ho_Chi_Minh"]),
            "daily_search_allocation": 20,
        },
        {
            "code": "US",
            "name": "Mỹ",
            "language": "en",
            "default_timezone": "America/New_York",
            "available_timezones_json": json.dumps(
                [
                    "America/New_York",
                    "America/Chicago",
                    "America/Denver",
                    "America/Los_Angeles",
                ]
            ),
            "daily_search_allocation": 30,
        },
        {
            "code": "JP",
            "name": "Nhật Bản",
            "language": "ja",
            "default_timezone": "Asia/Tokyo",
            "available_timezones_json": json.dumps(["Asia/Tokyo"]),
            "daily_search_allocation": 20,
        },
    ]
    for spec in market_specs:
        if not db.get(Market, spec["code"]):
            db.add(Market(**spec))
    db.flush()

    # 2. Default Settings
    default_settings = {
        "active_market": "US",
        "active_timeframe": "7d",
        "data_mode": "demo",
        "us_display_timezone": "America/New_York",
        "demo_fallback_enabled": settings.DEMO_FALLBACK_ENABLED,
        "approved_analytics_mode": settings.APPROVED_ANALYTICS_MODE,
        "ai_assistant_enabled": settings.AI_ASSISTANT_ENABLED,
        "search_quota_daily_limit": settings.SEARCH_QUOTA_DAILY_LIMIT,
        "general_quota_daily_limit": settings.GENERAL_QUOTA_DAILY_LIMIT,
        "youtube_cache_ttl_days": settings.YOUTUBE_CACHE_TTL_DAYS,
    }
    for key, val in default_settings.items():
        if not db.get(AppSetting, key):
            db.add(AppSetting(key=key, value_json=json.dumps(val)))
    db.flush()

    # 3. Default Research Board
    board = db.scalar(select(ResearchBoard).order_by(ResearchBoard.id.asc()))
    if not board:
        board = ResearchBoard(
            name="Chiến dịch Tìm Ngách Kênh Đầu Tiên",
            description="Không gian nghiên cứu so sánh VN / US / JP để chọn ngách có khả năng lặp lại thành công.",
            target_market="US",
        )
        db.add(board)
        db.flush()

    # 4. Starter Multi-level Niche Map (Section 5.3, 6 levels)
    existing_niche_count = db.query(Niche).count()
    niche_by_slug: dict[str, Niche] = {}
    if existing_niche_count == 0:
        niche_defs = [
            # Level 1: 8 Lĩnh vực khởi đầu (PDF p.11: Công nghệ, Ẩm thực, Giải trí, Lối sống, Du lịch, Giáo dục, Trò chơi, Thiên nhiên)
            ("tech", "Công nghệ", 1, "Lĩnh vực công nghệ, phần mềm và sản xuất nội dung AI", "US", "demo_seed", 60, 40, {"cost": 4, "skill": 4, "differentiation": 4, "volume_30": 5, "production_time": 4, "rights_control": 5}, 85.0),
            ("lifestyle-food", "Ẩm thực", 1, "Nấu ăn, meal prep, miniature cooking và ẩm thực đường phố", "VN", "demo_seed", 360, 40, {"cost": 5, "skill": 4, "differentiation": 3, "volume_30": 5, "production_time": 4, "rights_control": 5}, 84.0),
            ("entertainment", "Giải trí", 1, "Phim ngắn kể chuyện, hoạt hình, analog horror và giải trí số", "US", "demo_seed", 660, 40, {"cost": 3, "skill": 4, "differentiation": 4, "volume_30": 4, "production_time": 3, "rights_control": 4}, 74.0),
            ("lifestyle", "Lối sống", 1, "Không gian làm việc tối giản, thói quen năng suất và vlog đời thường", "US", "demo_seed", 960, 40, {"cost": 5, "skill": 4, "differentiation": 4, "volume_30": 5, "production_time": 4, "rights_control": 5}, 86.0),
            ("travel", "Du lịch", 1, "Khám phá văn hóa bản địa, du lịch đi bộ (walking tour) và hành trình", "JP", "demo_seed", 1260, 40, {"cost": 2, "skill": 4, "differentiation": 4, "volume_30": 3, "production_time": 2, "rights_control": 5}, 66.0),
            ("history-culture", "Giáo dục", 1, "Lịch sử thế giới, văn minh cổ đại, khoa học và hồ sơ chưa lời giải", "US", "demo_seed", 1560, 40, {"cost": 4, "skill": 4, "differentiation": 4, "volume_30": 5, "production_time": 3, "rights_control": 4}, 80.0),
            ("gaming", "Trò chơi", 1, "Xây dựng thế giới sandbox, thử thách sinh tồn và cốt truyện game", "US", "demo_seed", 1860, 40, {"cost": 5, "skill": 4, "differentiation": 3, "volume_30": 5, "production_time": 4, "rights_control": 4}, 82.0),
            ("nature", "Thiên nhiên", 1, "Thế giới động vật, âm thanh mưa rừng và thư giãn tự nhiên", "VN", "demo_seed", 2160, 40, {"cost": 4, "skill": 4, "differentiation": 3, "volume_30": 5, "production_time": 4, "rights_control": 4}, 80.0),
            # Level 2: Chủ đề
            ("ai", "Trí tuệ nhân tạo (AI)", 2, "Ứng dụng AI tạo sinh trong video, âm thanh và kể chuyện", "US", "trends_csv", 60, 190, {"cost": 4, "skill": 4, "differentiation": 4, "volume_30": 5, "production_time": 4, "rights_control": 5}, 85.0),
            ("ancient-history", "Lịch sử Cổ đại & Bí ẩn", 2, "Bí ẩn khảo cổ, nền văn minh thất lạc và sự kiện chưa giải mã", "US", "trends_csv", 560, 190, {"cost": 4, "skill": 4, "differentiation": 4, "volume_30": 4, "production_time": 3, "rights_control": 4}, 78.0),
            ("cooking-formats", "Nấu ăn Tinh gọn", 2, "Cơm hộp nhanh, nấu ăn tí hon và hướng dẫn trực quan", "JP", "trends_csv", 960, 190, {"cost": 4, "skill": 5, "differentiation": 3, "volume_30": 5, "production_time": 4, "rights_control": 5}, 84.0),
            ("ambient-relax", "Âm thanh & Thiên nhiên", 2, "Nhạc thư giãn và phim tài liệu động vật hoang dã", "VN", "trends_csv", 1240, 190, {"cost": 4, "skill": 4, "differentiation": 3, "volume_30": 5, "production_time": 4, "rights_control": 3}, 78.0),
            # Level 3: Ngách
            ("ai-video", "AI Video", 3, "Sản xuất video hoạt hình, trailer và phim ngắn bằng công cụ AI", "US", "trends_csv", 60, 340, {"cost": 4, "skill": 4, "differentiation": 4, "volume_30": 5, "production_time": 4, "rights_control": 5}, 85.0),
            ("ai-audio", "AI Voice & Music", 3, "Podcast AI, lồng tiếng nhân vật và âm nhạc AI", "US", "trends_csv", 310, 340, {"cost": 4, "skill": 3, "differentiation": 3, "volume_30": 4, "production_time": 4, "rights_control": 4}, 74.0),
            ("historical-mysteries", "Historical Mysteries", 3, "Phim tài liệu kể chuyện 8–15 phút về bí ẩn lịch sử", "US", "trends_csv", 560, 340, {"cost": 4, "skill": 4, "differentiation": 4, "volume_30": 4, "production_time": 3, "rights_control": 4}, 78.0),
            ("easy-meal-prep", "Easy Meal Prep & Bento", 3, "Chuẩn bị bữa ăn trong tuần, cơm hộp bento tối giản", "JP", "trends_csv", 920, 340, {"cost": 5, "skill": 5, "differentiation": 4, "volume_30": 5, "production_time": 4, "rights_control": 5}, 90.0),
            ("wildlife-doc", "Wildlife Documentary", 3, "Khám phá hành vi sinh tồn và thế giới động vật", "US", "trends_csv", 1220, 340, {"cost": 2, "skill": 3, "differentiation": 3, "volume_30": 4, "production_time": 2, "rights_control": 2}, 56.0),
            # Level 4: Ngách nhỏ
            ("ai-storytelling", "AI Storytelling", 4, "Kể chuyện cảm xúc hoặc kịch tính có nhân vật xuyên suốt bằng AI", "US", "trends_csv", 20, 500, {"cost": 4, "skill": 4, "differentiation": 5, "volume_30": 5, "production_time": 4, "rights_control": 5}, 88.0),
            ("ai-horror-anim", "Horror Animation", 4, "Hoạt hình kinh dị ngắn và truyện ma đô thị", "US", "manual", 260, 500, {"cost": 2, "skill": 2, "differentiation": 3, "volume_30": 3, "production_time": 2, "rights_control": 4}, 52.0),
            ("lost-civilizations", "Thành phố & Văn minh Thất lạc", 4, "Giải mã bằng chứng khảo cổ so với giả thuyết dân gian", "US", "manual", 560, 500, {"cost": 4, "skill": 4, "differentiation": 5, "volume_30": 4, "production_time": 3, "rights_control": 4}, 82.0),
            # Level 5: Chủ đề cụ thể
            ("ai-animal-stories", "AI Animal Stories", 5, "Chuyện kể về động vật (mèo, chó, giải cứu) sản xuất bằng AI", "US", "trends_csv", 0, 660, {"cost": 4, "skill": 4, "differentiation": 4, "volume_30": 5, "production_time": 4, "rights_control": 5}, 85.0),
            ("ai-cat-stories", "AI Cat Stories", 5, "Chuỗi video ngắn & dài kể hành trình cảm xúc của chú mèo AI", "US", "trends_csv", -120, 810, {"cost": 4, "skill": 5, "differentiation": 4, "volume_30": 5, "production_time": 4, "rights_control": 5}, 89.0),
            ("ai-dog-rescue", "Animal Rescue Stories", 5, "Câu chuyện giải cứu thú cưng giàu cảm xúc bằng hoạt hình AI", "US", "manual", 140, 810, {"cost": 4, "skill": 4, "differentiation": 4, "volume_30": 5, "production_time": 4, "rights_control": 5}, 85.0),
            ("miniature-cooking", "Miniature Cooking", 3, "Nấu món ăn tí hon với âm thanh ASMR không lời", "US", "trends_csv", 360, 340, {"cost": 4, "skill": 4, "differentiation": 4, "volume_30": 5, "production_time": 3, "rights_control": 5}, 82.0),
            ("cozy-desk", "Cozy Desk Setup", 2, "Thiết kế góc làm việc ấm cúng, bàn phím cơ và ánh sáng", "US", "trends_csv", 960, 190, {"cost": 3, "skill": 4, "differentiation": 4, "volume_30": 4, "production_time": 4, "rights_control": 5}, 78.0),
            ("japan-walking-vlog", "Japan Travel Vlog", 2, "Dạo phố Nhật Bản yên tĩnh 4K không lời bình", "JP", "trends_csv", 1260, 190, {"cost": 2, "skill": 4, "differentiation": 4, "volume_30": 3, "production_time": 3, "rights_control": 5}, 68.0),
            ("minecraft-builds", "Minecraft Builds", 2, "Timelapse xây dựng công trình kiến trúc trong Minecraft", "US", "trends_csv", 1860, 190, {"cost": 5, "skill": 4, "differentiation": 3, "volume_30": 5, "production_time": 3, "rights_control": 4}, 80.0),
        ]
        for slug, name, level, desc, mkt, src, px, py, scores, total in niche_defs:
            n = Niche(
                name=name,
                slug=slug,
                level=level,
                level_label=LEVEL_LABELS.get(level, "Ngách"),
                description=desc,
                market_code=mkt,
                source_type=src,
                feasibility_scores_json=json.dumps(scores),
                feasibility_total=compute_feasibility(scores) or total,
                position_x=float(px),
                position_y=float(py),
            )
            db.add(n)
            db.flush()
            niche_by_slug[slug] = n

        edge_pairs = [
            ("tech", "ai", "hierarchy"),
            ("ai", "ai-video", "hierarchy"),
            ("ai", "ai-audio", "hierarchy"),
            ("ai-video", "ai-storytelling", "hierarchy"),
            ("ai-video", "ai-horror-anim", "hierarchy"),
            ("ai-storytelling", "ai-animal-stories", "hierarchy"),
            ("ai-animal-stories", "ai-cat-stories", "hierarchy"),
            ("ai-animal-stories", "ai-dog-rescue", "hierarchy"),
            ("history-culture", "ancient-history", "hierarchy"),
            ("ancient-history", "historical-mysteries", "hierarchy"),
            ("historical-mysteries", "lost-civilizations", "hierarchy"),
            ("lifestyle-food", "cooking-formats", "hierarchy"),
            ("cooking-formats", "easy-meal-prep", "hierarchy"),
            ("cooking-formats", "miniature-cooking", "hierarchy"),
            ("entertainment", "ai-horror-anim", "hierarchy"),
            ("lifestyle", "cozy-desk", "hierarchy"),
            ("travel", "japan-walking-vlog", "hierarchy"),
            ("gaming", "minecraft-builds", "hierarchy"),
            ("nature", "ambient-relax", "hierarchy"),
            ("ambient-relax", "wildlife-doc", "hierarchy"),
            # Cross-niche link example from Section 5.3
            ("ai-storytelling", "ai-horror-anim", "cross_link"),
        ]
        for p_slug, c_slug, rel in edge_pairs:
            db.add(
                NicheEdge(
                    parent_niche_id=niche_by_slug[p_slug].id,
                    child_niche_id=niche_by_slug[c_slug].id,
                    relation_type=rel,
                )
            )
        db.flush()
    else:
        for n in db.scalars(select(Niche)).all():
            niche_by_slug[n.slug] = n

    # 5. Multilingual Keyword Set (Section 8.2) & Many-to-many Niche links
    localized_topics = [
        ("ai-cat-stories", "VN", "vi", "chuyện mèo AI"),
        ("ai-cat-stories", "VN", "vi", "mèo AI"),
        ("ai-cat-stories", "US", "en", "AI Cat Story"),
        ("ai-cat-stories", "JP", "ja", "AI猫動画"),
        ("ai-cat-stories", "JP", "ja", "AI猫"),
        ("ai-animal-stories", "US", "en", "AI Cat Story"),
        ("ai-animal-stories", "US", "en", "AI Animal Rescue"),
        ("ai-video", "US", "en", "AI Video Generator"),
        ("ai-video", "US", "en", "AI Movie Trailer"),
        ("ai-horror-anim", "VN", "vi", "truyện ma"),
        ("ai-horror-anim", "US", "en", "Scary Stories"),
        ("ai-horror-anim", "JP", "ja", "怖い話"),
        ("historical-mysteries", "VN", "vi", "bí ẩn lịch sử"),
        ("historical-mysteries", "US", "en", "Historical Mysteries"),
        ("historical-mysteries", "JP", "ja", "歴史ミステリー"),
        ("easy-meal-prep", "VN", "vi", "cơm hộp đơn giản"),
        ("easy-meal-prep", "US", "en", "Easy Meal Prep"),
        ("easy-meal-prep", "JP", "ja", "簡単お弁当"),
        ("ambient-relax", "VN", "vi", "nhạc thư giãn"),
        ("ambient-relax", "US", "en", "Relaxing Music"),
        ("ambient-relax", "JP", "ja", "癒し音楽"),
        ("wildlife-doc", "VN", "vi", "thế giới động vật"),
        ("wildlife-doc", "US", "en", "Wildlife Documentary"),
        ("wildlife-doc", "JP", "ja", "動物ドキュメンタリー"),
        ("miniature-cooking", "US", "en", "Miniature Cooking"),
        ("cozy-desk", "US", "en", "Cozy Desk Setup"),
        ("japan-walking-vlog", "JP", "ja", "東京散歩 4K"),
        ("japan-walking-vlog", "US", "en", "Japan Travel Vlog"),
        ("minecraft-builds", "US", "en", "Minecraft Builds"),
    ]
    for slug, mkt, lang, kw_text in localized_topics:
        kw = get_or_create_keyword(db, kw_text, lang, market_code=mkt, source="demo_seed")
        niche = niche_by_slug.get(slug)
        if niche:
            exists_link = db.scalar(
                select(NicheKeyword).where(
                    NicheKeyword.niche_id == niche.id,
                    NicheKeyword.keyword_id == kw.id,
                    NicheKeyword.market_code == mkt,
                )
            )
            if not exists_link:
                db.add(
                    NicheKeyword(
                        niche_id=niche.id,
                        keyword_id=kw.id,
                        market_code=mkt,
                        localized_query=kw_text,
                        relevance_note="Từ khóa hạt giống bản địa hóa",
                    )
                )
    db.flush()

    # 6. Demo YouTube Channels & Videos (labeled source_mode='demo_seed')
    if db.query(ChannelCache).count() == 0:
        demo_channels = [
            ChannelCache(
                channel_id="UC_DEMO_WHISKER_AI",
                title="Whisker Tales AI Studio",
                handle="@whiskertalesai",
                description="Heartwarming AI animated feline adventures and rescue stories uploaded thrice weekly.",
                thumbnail_url="https://placehold.co/160x160/151E32/8B7CFF?text=WT",
                banner_url="https://placehold.co/1280x260/101728/8B7CFF?text=Whisker+Tales+AI+Studio",
                uploads_playlist_id="UU_DEMO_WHISKER_AI",
                subscriber_count=845000,
                hidden_subscriber_count=False,
                view_count=124500000,
                video_count=192,
                country="US",
                published_at="2024-03-14T00:00:00Z",
                recent_video_ids_json=json.dumps(
                    ["vid_us_cat_01", "vid_us_cat_02", "vid_us_cat_03", "vid_us_cat_04"]
                ),
                evaluation_checklist_json=json.dumps(
                    {
                        "same_niche_recent_month": True,
                        "three_breakout_videos": True,
                        "multi_week_consistency": True,
                        "repeatable_series": True,
                        "learnable_with_current_resources": True,
                        "differentiation_potential": True,
                        "one_off_event_dependency": "low",
                    }
                ),
                is_verified_leader=True,
                source_mode="demo_seed",
                fetched_at=now,
                refresh_at=refresh,
                expires_at=expires,
            ),
            ChannelCache(
                channel_id="UC_DEMO_CHRONICLE_VAULT",
                title="Chronicle Vault Mysteries",
                handle="@chroniclevault",
                description="Deep-dive 12-minute documentaries separating archaeological evidence from historical myth.",
                thumbnail_url="https://placehold.co/160x160/151E32/34D399?text=CV",
                banner_url="https://placehold.co/1280x260/101728/34D399?text=Chronicle+Vault+Mysteries",
                uploads_playlist_id="UU_DEMO_CHRONICLE_VAULT",
                subscriber_count=420000,
                hidden_subscriber_count=False,
                view_count=58200000,
                video_count=118,
                country="US",
                published_at="2023-08-21T00:00:00Z",
                recent_video_ids_json=json.dumps(["vid_us_hist_01", "vid_us_hist_02"]),
                evaluation_checklist_json=json.dumps(
                    {
                        "same_niche_recent_month": True,
                        "three_breakout_videos": True,
                        "multi_week_consistency": True,
                        "repeatable_series": True,
                        "learnable_with_current_resources": True,
                        "differentiation_potential": True,
                        "one_off_event_dependency": "low",
                    }
                ),
                is_verified_leader=True,
                source_mode="demo_seed",
                fetched_at=now,
                refresh_at=refresh,
                expires_at=expires,
            ),
            ChannelCache(
                channel_id="UC_DEMO_NEKO_JP",
                title="こねこAI物語ラボ",
                handle="@konekoailab",
                description="AIアニメーションで描く小さな子猫の心温まる日常ストーリー。",
                thumbnail_url="https://placehold.co/160x160/151E32/60A5FA?text=JP",
                banner_url="https://placehold.co/1280x260/101728/60A5FA?text=Koneko+AI+Lab+JP",
                uploads_playlist_id="UU_DEMO_NEKO_JP",
                subscriber_count=None,
                hidden_subscriber_count=True,
                view_count=39100000,
                video_count=145,
                country="JP",
                published_at="2024-06-10T00:00:00Z",
                recent_video_ids_json=json.dumps(["vid_jp_cat_01", "vid_jp_cat_02"]),
                evaluation_checklist_json=json.dumps({}),
                is_verified_leader=False,
                source_mode="demo_seed",
                fetched_at=now,
                refresh_at=refresh,
                expires_at=expires,
            ),
            ChannelCache(
                channel_id="UC_DEMO_MEO_VN",
                title="Trạm Kể Chuyện Mèo AI",
                handle="@trammeoai",
                description="Phim hoạt hình AI kể chuyện mèo con đi lạc và bài học gia đình bằng tiếng Việt.",
                thumbnail_url="https://placehold.co/160x160/151E32/FBBF24?text=VN",
                banner_url="https://placehold.co/1280x260/101728/FBBF24?text=Tram+Ke+Chuyen+Meo+AI",
                uploads_playlist_id="UU_DEMO_MEO_VN",
                subscriber_count=128000,
                hidden_subscriber_count=False,
                view_count=19400000,
                video_count=86,
                country="VN",
                published_at="2024-09-02T00:00:00Z",
                recent_video_ids_json=json.dumps(["vid_vn_cat_01", "vid_vn_cat_02"]),
                evaluation_checklist_json=json.dumps({}),
                is_verified_leader=True,
                source_mode="demo_seed",
                fetched_at=now,
                refresh_at=refresh,
                expires_at=expires,
            ),
        ]
        db.add_all(demo_channels)
        db.flush()

        demo_videos = [
            VideoCache(
                video_id="vid_us_cat_01",
                channel_id="UC_DEMO_WHISKER_AI",
                channel_title="Whisker Tales AI Studio",
                title="Little Ginger Kitten Braves the Snowstorm to Find Home (AI Cat Story)",
                description="An emotional AI animated cat rescue story built with consistent character prompts.",
                thumbnail_url="https://placehold.co/640x360/151E32/8B7CFF?text=Ginger+Kitten+Snowstorm",
                published_at=(now - timedelta(days=3)).isoformat(),
                duration_iso="PT8M42S",
                duration_seconds=522,
                aspect_hint="landscape",
                confirmed_format="confirmed_long",
                view_count=2420000,
                like_count=94000,
                comment_count=3820,
                market_code="US",
                source_mode="demo_seed",
                fetched_at=now,
                refresh_at=refresh,
                expires_at=expires,
            ),
            VideoCache(
                video_id="vid_us_cat_02",
                channel_id="UC_DEMO_WHISKER_AI",
                channel_title="Whisker Tales AI Studio",
                title="Stray Cat Opens Bakery With Chef Dog #shorts",
                description="60-second vertical AI cat story.",
                thumbnail_url="https://placehold.co/360x640/151E32/34D399?text=Cat+Bakery+Shorts",
                published_at=(now - timedelta(days=5)).isoformat(),
                duration_iso="PT58S",
                duration_seconds=58,
                aspect_hint="vertical",
                confirmed_format="confirmed_shorts",
                view_count=1850000,
                like_count=112000,
                comment_count=1950,
                market_code="US",
                source_mode="demo_seed",
                fetched_at=now,
                refresh_at=refresh,
                expires_at=expires,
            ),
            VideoCache(
                video_id="vid_us_cat_03",
                channel_id="UC_DEMO_WHISKER_AI",
                channel_title="Whisker Tales AI Studio",
                title="Behind the Scenes: 2-Minute Landscape AI Cat Story Workflow",
                description="Horizontal 2-minute breakdown — must remain unconfirmed rather than auto-tagged as Shorts (T12).",
                thumbnail_url="https://placehold.co/640x360/151E32/FBBF24?text=2m+Landscape+Workflow",
                published_at=(now - timedelta(days=9)).isoformat(),
                duration_iso="PT2M05S",
                duration_seconds=125,
                aspect_hint="landscape",
                confirmed_format="unconfirmed",
                view_count=640000,
                like_count=31000,
                comment_count=940,
                market_code="US",
                source_mode="demo_seed",
                fetched_at=now,
                refresh_at=refresh,
                expires_at=expires,
            ),
            VideoCache(
                video_id="vid_us_cat_04",
                channel_id="UC_DEMO_WHISKER_AI",
                channel_title="Whisker Tales AI Studio",
                title="Firefighter Rescues Tiny Calico Kitten From Flooded Tunnel",
                description="Episode 14 in our AI Animal Rescue series.",
                thumbnail_url="https://placehold.co/640x360/151E32/60A5FA?text=Calico+Rescue+Ep14",
                published_at=(now - timedelta(days=14)).isoformat(),
                duration_iso="PT10M15S",
                duration_seconds=615,
                aspect_hint="landscape",
                confirmed_format="confirmed_long",
                view_count=1290000,
                like_count=54000,
                comment_count=2140,
                market_code="US",
                source_mode="demo_seed",
                fetched_at=now,
                refresh_at=refresh,
                expires_at=expires,
            ),
            VideoCache(
                video_id="vid_us_hist_01",
                channel_id="UC_DEMO_CHRONICLE_VAULT",
                channel_title="Chronicle Vault Mysteries",
                title="The Vanished Bronze Age Metropolis Nobody Can Explain (Historical Mysteries)",
                description="Comparing satellite lidar evidence against ancient Mediterranean chronicles.",
                thumbnail_url="https://placehold.co/640x360/151E32/34D399?text=Bronze+Age+Mystery",
                published_at=(now - timedelta(days=6)).isoformat(),
                duration_iso="PT14M28S",
                duration_seconds=868,
                aspect_hint="landscape",
                confirmed_format="confirmed_long",
                view_count=980000,
                like_count=46000,
                comment_count=3410,
                market_code="US",
                source_mode="demo_seed",
                fetched_at=now,
                refresh_at=refresh,
                expires_at=expires,
            ),
            VideoCache(
                video_id="vid_us_hist_02",
                channel_id="UC_DEMO_CHRONICLE_VAULT",
                channel_title="Chronicle Vault Mysteries",
                title="3 Archaeological Clues Inside the Lost Desert Library",
                description="Historical documentary episode separating primary sources from legend.",
                thumbnail_url="https://placehold.co/640x360/151E32/34D399?text=Desert+Library+Clues",
                published_at=(now - timedelta(days=16)).isoformat(),
                duration_iso="PT12M10S",
                duration_seconds=730,
                aspect_hint="landscape",
                confirmed_format="confirmed_long",
                view_count=720000,
                like_count=33000,
                comment_count=1890,
                market_code="US",
                source_mode="demo_seed",
                fetched_at=now,
                refresh_at=refresh,
                expires_at=expires,
            ),
            VideoCache(
                video_id="vid_jp_cat_01",
                channel_id="UC_DEMO_NEKO_JP",
                channel_title="こねこAI物語ラボ",
                title="雨の日に拾われた小さな三毛猫の恩返し【AI猫動画】",
                description="日本の視聴者向けAI猫ストーリー動画。",
                thumbnail_url="https://placehold.co/640x360/151E32/60A5FA?text=JP+AI+Neko+Story",
                published_at=(now - timedelta(days=4)).isoformat(),
                duration_iso="PT7M35S",
                duration_seconds=455,
                aspect_hint="landscape",
                confirmed_format="confirmed_long",
                view_count=890000,
                like_count=41000,
                comment_count=1620,
                market_code="JP",
                source_mode="demo_seed",
                fetched_at=now,
                refresh_at=refresh,
                expires_at=expires,
            ),
            VideoCache(
                video_id="vid_jp_cat_02",
                channel_id="UC_DEMO_NEKO_JP",
                channel_title="こねこAI物語ラボ",
                title="お弁当を作る茶トラ子猫の朝ルーティン #AI猫",
                description="縦型ショート候補のAI猫動画。",
                thumbnail_url="https://placehold.co/360x640/151E32/60A5FA?text=JP+Neko+Bento",
                published_at=(now - timedelta(days=8)).isoformat(),
                duration_iso="PT49S",
                duration_seconds=49,
                aspect_hint="vertical",
                confirmed_format="confirmed_shorts",
                view_count=1120000,
                like_count=68000,
                comment_count=920,
                market_code="JP",
                source_mode="demo_seed",
                fetched_at=now,
                refresh_at=refresh,
                expires_at=expires,
            ),
            VideoCache(
                video_id="vid_vn_cat_01",
                channel_id="UC_DEMO_MEO_VN",
                channel_title="Trạm Kể Chuyện Mèo AI",
                title="Chú Mèo Mướp Đi Chợ Nấu Bữa Cơm Mưa Giông Cứu Cả Đàn (Chuyện Mèo AI)",
                description="Phim hoạt hình chuyện mèo AI cảm xúc dành cho gia đình Việt.",
                thumbnail_url="https://placehold.co/640x360/151E32/FBBF24?text=Chuyen+Meo+AI+VN",
                published_at=(now - timedelta(days=2)).isoformat(),
                duration_iso="PT9M12S",
                duration_seconds=552,
                aspect_hint="landscape",
                confirmed_format="confirmed_long",
                view_count=540000,
                like_count=24500,
                comment_count=1180,
                market_code="VN",
                source_mode="demo_seed",
                fetched_at=now,
                refresh_at=refresh,
                expires_at=expires,
            ),
            VideoCache(
                video_id="vid_vn_cat_02",
                channel_id="UC_DEMO_MEO_VN",
                channel_title="Trạm Kể Chuyện Mèo AI",
                title="Mèo Con Mở Quán Phở Đêm Giúp Chú Chó Già #shorts",
                description="Tập ngắn 52 giây chuyện mèo AI Việt Nam.",
                thumbnail_url="https://placehold.co/360x640/151E32/FBBF24?text=Meo+Mo+Quan+Pho",
                published_at=(now - timedelta(days=7)).isoformat(),
                duration_iso="PT52S",
                duration_seconds=52,
                aspect_hint="vertical",
                confirmed_format="confirmed_shorts",
                view_count=780000,
                like_count=43000,
                comment_count=840,
                market_code="VN",
                source_mode="demo_seed",
                fetched_at=now,
                refresh_at=refresh,
                expires_at=expires,
            ),
        ]
        db.add_all(demo_videos)
        db.flush()

    # 7. Starter Workspace Items, Channel Research Note, and Video Ideas
    if db.query(SavedItem).count() == 0:
        cat_niche = niche_by_slug.get("ai-cat-stories")
        hist_niche = niche_by_slug.get("historical-mysteries")
        db.add_all(
            [
                SavedItem(
                    board_id=board.id,
                    item_type="channel",
                    item_id="UC_DEMO_WHISKER_AI",
                    label="Whisker Tales AI Studio",
                    subtitle="@whiskertalesai • 845K subscribers",
                    market_code="US",
                    research_status="potential",
                    decision_label="Thử nghiệm",
                    metadata_json=json.dumps({"source_mode": "demo_seed"}),
                ),
                SavedItem(
                    board_id=board.id,
                    item_type="niche",
                    item_id=str(cat_niche.id if cat_niche else 1),
                    label="AI Cat Stories",
                    subtitle="AI > AI Video > AI Storytelling > AI Animal Stories",
                    market_code="US",
                    research_status="potential",
                    decision_label="Thử nghiệm",
                    metadata_json=json.dumps({"feasibility": 89, "attraction": 92}),
                ),
                SavedItem(
                    board_id=board.id,
                    item_type="niche",
                    item_id=str(hist_niche.id if hist_niche else 2),
                    label="Historical Mysteries",
                    subtitle="Lịch sử & Bí ẩn > Lịch sử Cổ đại & Bí ẩn",
                    market_code="US",
                    research_status="reviewing",
                    decision_label="Thử nghiệm",
                    metadata_json=json.dumps({"feasibility": 78, "attraction": 81}),
                ),
                SavedItem(
                    board_id=board.id,
                    item_type="keyword",
                    item_id="AI Cat Story",
                    label="AI Cat Story",
                    subtitle="Breakout • Mỹ (US)",
                    market_code="US",
                    research_status="potential",
                    decision_label="Thử nghiệm",
                    metadata_json=json.dumps({"is_breakout": True}),
                ),
            ]
        )
        db.add(
            ResearchNote(
                board_id=board.id,
                target_type="channel",
                target_id="UC_DEMO_WHISKER_AI",
                title="Phân tích công thức kể chuyện Whisker Tales AI Studio",
                audience_note="Khán giả yêu thú cưng tại Mỹ & quốc tế, xem trên TV/điện thoại cùng gia đình.",
                storytelling_note="Cấu trúc 3 hồi rõ ràng: Biến cố ngoài trời -> Hành động vượt khó -> Đoàn tụ ấm áp.",
                hook_note="3 giây đầu luôn đặt nhân vật mèo con vào tình huống tương phản mạnh (bão tuyết / ngõ tối).",
                visual_style_note="Ánh sáng điện ảnh ấm, giữ đồng nhất màu lông & phụ kiện khăn choàng đỏ xuyên suốt.",
                learnable_points="Có thể chuẩn hóa character sheet cố định để tái sử dụng cho chuỗi 30 tập.",
                differentiation_idea="Kết hợp bối cảnh văn hóa Á Đông / làng quê yên bình thay vì chỉ bối cảnh thành phố Mỹ.",
                freeform_body="Kênh duy trì 3 video nổi bật liên tiếp trong 3 tuần gần đây — đạt chuẩn kênh dẫn đầu lặp lại.",
            )
        )
        db.add_all(
            [
                VideoIdea(
                    board_id=board.id,
                    niche_id=cat_niche.id if cat_niche else None,
                    title="Chú mèo mướp mở trạm trú mưa bằng thùng carton cho chim sẻ bị ướt",
                    format_type="long",
                    target_market="US",
                    hook_angle="Cơn mưa lớn cuốn trôi tổ chim ngay trước hiên nhà, chú mèo đặt chiếc ô lá sen ra đỡ.",
                    outline="1. Mở đầu cơn giông (0:00-0:45) | 2. Xây trạm trú ẩn (0:45-4:30) | 3. Đêm ấm áp & bình minh (4:30-8:30)",
                    source_inspiration="Whisker Tales AI Studio + AI Cat Story Breakout",
                    priority=1,
                    status="ready",
                ),
                VideoIdea(
                    board_id=board.id,
                    niche_id=cat_niche.id if cat_niche else None,
                    title="60 giây mèo con phụ ông lão sửa đồng hồ cổ tìm lại chiếc chìa khóa thất lạc",
                    format_type="shorts",
                    target_market="JP",
                    hook_angle="Chiếc đồng hồ điểm 12 giờ bỗng kẹt cứng, chú mèo chui vào khe tủ gỗ cổ.",
                    outline="3 cảnh nhanh không lời thoại, tập trung âm thanh ASMR bánh răng đồng hồ.",
                    source_inspiration="こねこAI物語ラボ (@konekoailab)",
                    priority=1,
                    status="draft",
                ),
                VideoIdea(
                    board_id=board.id,
                    niche_id=hist_niche.id if hist_niche else None,
                    title="Bản đồ đồng bị chôn vùi: Bằng chứng khảo cổ thật sự nói gì về thành phố thất lạc?",
                    format_type="long",
                    target_market="US",
                    hook_angle="So sánh trực diện 2 trang nhật ký khai quật năm 1924 với ảnh quét Lidar hiện đại.",
                    outline="Tách rõ cột Bằng chứng vật chất vs Giả thuyết chưa kiểm chứng.",
                    source_inspiration="Chronicle Vault Mysteries",
                    priority=2,
                    status="draft",
                ),
            ]
        )
        db.flush()

    db.commit()
    return {
        "markets": db.query(Market).count(),
        "niches": db.query(Niche).count(),
        "keywords": db.query(Keyword).count(),
        "channels": db.query(ChannelCache).count(),
        "videos": db.query(VideoCache).count(),
    }
