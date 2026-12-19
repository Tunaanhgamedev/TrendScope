from __future__ import annotations

from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from backend.database.connection import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Market(Base):
    """01. markets — Quốc gia, ngôn ngữ, múi giờ."""

    __tablename__ = "markets"

    code: Mapped[str] = mapped_column(String(8), primary_key=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    language: Mapped[str] = mapped_column(String(10), nullable=False)
    default_timezone: Mapped[str] = mapped_column(String(64), nullable=False)
    available_timezones_json: Mapped[str] = mapped_column(Text, default="[]")
    daily_search_allocation: Mapped[int] = mapped_column(Integer, default=20)


class Keyword(Base):
    """02. keywords — Từ khóa nguyên bản và dạng chuẩn hóa."""

    __tablename__ = "keywords"
    __table_args__ = (
        UniqueConstraint("normalized_text", "language", name="uq_keyword_norm_lang"),
        Index("ix_keywords_normalized", "normalized_text"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    original_text: Mapped[str] = mapped_column(String(255), nullable=False)
    normalized_text: Mapped[str] = mapped_column(String(255), nullable=False)
    language: Mapped[str] = mapped_column(String(10), default="en")
    market_code: Mapped[str | None] = mapped_column(
        String(8), ForeignKey("markets.code", ondelete="SET NULL"), nullable=True
    )
    category: Mapped[str] = mapped_column(String(120), default="general")
    source: Mapped[str] = mapped_column(String(64), default="trends_csv")
    last_searched_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class TrendImport(Base):
    """03. trend_imports — Lịch sử nhập CSV Google Trends (chống trùng file qua SHA-256)."""

    __tablename__ = "trend_imports"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    file_hash_sha256: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    csv_type: Mapped[str] = mapped_column(String(50), nullable=False)
    market_code: Mapped[str] = mapped_column(
        String(8), ForeignKey("markets.code", ondelete="CASCADE"), nullable=False
    )
    property_name: Mapped[str] = mapped_column(String(50), default="YouTube Search")
    timeframe: Mapped[str] = mapped_column(String(50), default="30d")
    category: Mapped[str] = mapped_column(String(120), default="All categories")
    comparison_group: Mapped[str] = mapped_column(String(128), index=True, nullable=False)
    row_count: Mapped[int] = mapped_column(Integer, default=0)
    period_start: Mapped[str | None] = mapped_column(String(32), nullable=True)
    period_end: Mapped[str | None] = mapped_column(String(32), nullable=True)
    source_label: Mapped[str] = mapped_column(String(32), default="user_upload")
    imported_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class TrendValue(Base):
    """04. trend_values — Chỉ số quan tâm, tăng trưởng, Breakout và chuỗi thời gian."""

    __tablename__ = "trend_values"
    __table_args__ = (
        Index("ix_trend_values_market_type", "market_code", "record_type"),
        Index("ix_trend_values_group", "comparison_group"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    import_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("trend_imports.id", ondelete="CASCADE"), nullable=False
    )
    keyword_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("keywords.id", ondelete="CASCADE"), nullable=False
    )
    market_code: Mapped[str] = mapped_column(
        String(8), ForeignKey("markets.code", ondelete="CASCADE"), nullable=False
    )
    property_name: Mapped[str] = mapped_column(String(50), default="YouTube Search")
    record_type: Mapped[str] = mapped_column(String(32), default="rising")
    timeframe: Mapped[str] = mapped_column(String(32), default="30d")
    period_start: Mapped[str | None] = mapped_column(String(32), nullable=True)
    period_end: Mapped[str | None] = mapped_column(String(32), nullable=True)
    point_date: Mapped[str | None] = mapped_column(String(32), nullable=True)
    interest_index: Mapped[float | None] = mapped_column(Float, nullable=True)
    growth_percent: Mapped[float | None] = mapped_column(Float, nullable=True)
    is_breakout: Mapped[bool] = mapped_column(Boolean, default=False)
    raw_growth_label: Mapped[str | None] = mapped_column(String(64), nullable=True)
    region_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    comparison_group: Mapped[str] = mapped_column(String(128), nullable=False)
    imported_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Niche(Base):
    """05. niches — Danh sách ngách đa cấp trên Bản đồ ngách tương tác."""

    __tablename__ = "niches"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    slug: Mapped[str] = mapped_column(String(220), unique=True, index=True, nullable=False)
    level: Mapped[int] = mapped_column(Integer, default=1)
    level_label: Mapped[str] = mapped_column(String(64), default="Lĩnh vực")
    description: Mapped[str] = mapped_column(Text, default="")
    market_code: Mapped[str] = mapped_column(String(8), default="US")
    source_type: Mapped[str] = mapped_column(String(50), default="manual")
    feasibility_scores_json: Mapped[str] = mapped_column(Text, default="{}")
    feasibility_total: Mapped[float] = mapped_column(Float, default=0.0)
    search_attraction_override: Mapped[float | None] = mapped_column(Float, nullable=True)
    position_x: Mapped[float] = mapped_column(Float, default=0.0)
    position_y: Mapped[float] = mapped_column(Float, default=0.0)
    is_collapsed: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class NicheEdge(Base):
    """06. niche_edges — Quan hệ phân cấp hoặc liên kết ngang giữa các ngách."""

    __tablename__ = "niche_edges"
    __table_args__ = (
        UniqueConstraint("parent_niche_id", "child_niche_id", name="uq_niche_edge"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    parent_niche_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("niches.id", ondelete="CASCADE"), nullable=False
    )
    child_niche_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("niches.id", ondelete="CASCADE"), nullable=False
    )
    relation_type: Mapped[str] = mapped_column(String(32), default="hierarchy")


class NicheKeyword(Base):
    """07. niche_keywords — Quan hệ nhiều-nhiều từ khóa và ngách theo thị trường."""

    __tablename__ = "niche_keywords"
    __table_args__ = (
        UniqueConstraint("niche_id", "keyword_id", "market_code", name="uq_niche_kw_market"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    niche_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("niches.id", ondelete="CASCADE"), nullable=False
    )
    keyword_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("keywords.id", ondelete="CASCADE"), nullable=False
    )
    market_code: Mapped[str] = mapped_column(String(8), default="US")
    localized_query: Mapped[str] = mapped_column(String(255), default="")
    relevance_note: Mapped[str] = mapped_column(String(255), default="")


class YouTubeSearchCache(Base):
    """08. youtube_search_cache — Kết quả tìm kiếm YouTube tạm thời (tối đa 30 ngày)."""

    __tablename__ = "youtube_search_cache"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    cache_key: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    query: Mapped[str] = mapped_column(String(255), nullable=False)
    market_code: Mapped[str] = mapped_column(String(8), index=True, nullable=False)
    language: Mapped[str] = mapped_column(String(16), default="en")
    published_range: Mapped[str] = mapped_column(String(32), default="30d")
    duration_filter: Mapped[str] = mapped_column(String(32), default="any")
    order_by: Mapped[str] = mapped_column(String(32), default="viewCount")
    video_ids_json: Mapped[str] = mapped_column(Text, default="[]")
    total_results_estimate: Mapped[int] = mapped_column(Integer, default=0)
    source_mode: Mapped[str] = mapped_column(String(32), default="youtube_api")
    fetched_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    refresh_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True, default=utcnow)
    access_scope: Mapped[str] = mapped_column(String(32), default="public_standard")


class VideoCache(Base):
    """09. video_cache — Thông tin video công khai tạm thời (3 trạng thái định dạng)."""

    __tablename__ = "video_cache"

    video_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    channel_id: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    channel_title: Mapped[str] = mapped_column(String(255), default="")
    title: Mapped[str] = mapped_column(String(500), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="")
    thumbnail_url: Mapped[str] = mapped_column(String(500), default="")
    published_at: Mapped[str] = mapped_column(String(64), default="")
    duration_iso: Mapped[str] = mapped_column(String(32), default="PT0S")
    duration_seconds: Mapped[int] = mapped_column(Integer, default=0)
    aspect_hint: Mapped[str] = mapped_column(String(32), default="unknown")
    confirmed_format: Mapped[str] = mapped_column(String(32), default="unconfirmed")
    view_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    like_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    comment_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    market_code: Mapped[str] = mapped_column(String(8), default="US")
    availability_status: Mapped[str] = mapped_column(String(32), default="available")
    raw_payload_json: Mapped[str] = mapped_column(Text, default="{}")
    source_mode: Mapped[str] = mapped_column(String(32), default="youtube_api")
    fetched_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    refresh_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True, default=utcnow)
    access_scope: Mapped[str] = mapped_column(String(32), default="public_standard")


class ChannelCache(Base):
    """10. channel_cache — Hồ sơ kênh công khai tạm thời và phiếu đánh giá 7 tiêu chí."""

    __tablename__ = "channel_cache"

    channel_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    handle: Mapped[str] = mapped_column(String(128), index=True, default="")
    description: Mapped[str] = mapped_column(Text, default="")
    thumbnail_url: Mapped[str] = mapped_column(String(500), default="")
    banner_url: Mapped[str] = mapped_column(String(500), default="")
    uploads_playlist_id: Mapped[str] = mapped_column(String(128), default="")
    subscriber_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    hidden_subscriber_count: Mapped[bool] = mapped_column(Boolean, default=False)
    view_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    video_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    country: Mapped[str | None] = mapped_column(String(16), nullable=True)
    published_at: Mapped[str | None] = mapped_column(String(64), nullable=True)
    recent_video_ids_json: Mapped[str] = mapped_column(Text, default="[]")
    evaluation_checklist_json: Mapped[str] = mapped_column(Text, default="{}")
    is_verified_leader: Mapped[bool] = mapped_column(Boolean, default=False)
    raw_payload_json: Mapped[str] = mapped_column(Text, default="{}")
    source_mode: Mapped[str] = mapped_column(String(32), default="youtube_api")
    fetched_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    refresh_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True, default=utcnow)
    access_scope: Mapped[str] = mapped_column(String(32), default="public_standard")


class ResearchBoard(Base):
    """11. research_boards — Các không gian/dự án nghiên cứu của người dùng."""

    __tablename__ = "research_boards"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="")
    target_market: Mapped[str] = mapped_column(String(8), default="US")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class ResearchNote(Base):
    """12. research_notes — Ghi chú nghiên cứu cá nhân (6 mục chuyên sâu + tự do)."""

    __tablename__ = "research_notes"
    __table_args__ = (
        Index("ix_research_notes_target", "target_type", "target_id"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    board_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("research_boards.id", ondelete="CASCADE"), nullable=False
    )
    target_type: Mapped[str] = mapped_column(String(32), nullable=False)
    target_id: Mapped[str] = mapped_column(String(128), nullable=False)
    title: Mapped[str] = mapped_column(String(255), default="")
    audience_note: Mapped[str] = mapped_column(Text, default="")
    storytelling_note: Mapped[str] = mapped_column(Text, default="")
    hook_note: Mapped[str] = mapped_column(Text, default="")
    visual_style_note: Mapped[str] = mapped_column(Text, default="")
    learnable_points: Mapped[str] = mapped_column(Text, default="")
    differentiation_idea: Mapped[str] = mapped_column(Text, default="")
    freeform_body: Mapped[str] = mapped_column(Text, default="")
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class SavedItem(Base):
    """13. saved_items — Danh sách lưu cá nhân (Kênh, Từ khóa, Ngách, Video)."""

    __tablename__ = "saved_items"
    __table_args__ = (
        UniqueConstraint("board_id", "item_type", "item_id", name="uq_board_saved_item"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    board_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("research_boards.id", ondelete="CASCADE"), nullable=False
    )
    item_type: Mapped[str] = mapped_column(String(32), nullable=False)
    item_id: Mapped[str] = mapped_column(String(128), index=True, nullable=False)
    label: Mapped[str] = mapped_column(String(255), nullable=False)
    subtitle: Mapped[str] = mapped_column(String(255), default="")
    market_code: Mapped[str] = mapped_column(String(8), default="US")
    research_status: Mapped[str] = mapped_column(String(32), default="new")
    decision_label: Mapped[str] = mapped_column(String(64), default="")
    metadata_json: Mapped[str] = mapped_column(Text, default="{}")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class VideoIdea(Base):
    """14. video_ideas — Danh sách 30 ý tưởng sản xuất nội dung cho ngách."""

    __tablename__ = "video_ideas"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    board_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("research_boards.id", ondelete="CASCADE"), nullable=False
    )
    niche_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("niches.id", ondelete="SET NULL"), nullable=True
    )
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    format_type: Mapped[str] = mapped_column(String(32), default="long")
    target_market: Mapped[str] = mapped_column(String(8), default="US")
    hook_angle: Mapped[str] = mapped_column(Text, default="")
    outline: Mapped[str] = mapped_column(Text, default="")
    source_inspiration: Mapped[str] = mapped_column(String(255), default="")
    priority: Mapped[int] = mapped_column(Integer, default=2)
    status: Mapped[str] = mapped_column(String(32), default="draft")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class ApiUsage(Base):
    """15. api_usage — Hạn mức YouTube Data API đã sử dụng theo ngày PT."""

    __tablename__ = "api_usage"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    quota_date_pt: Mapped[str] = mapped_column(String(16), index=True, nullable=False)
    endpoint_name: Mapped[str] = mapped_column(String(64), nullable=False)
    search_calls_used: Mapped[int] = mapped_column(Integer, default=0)
    general_units_used: Mapped[int] = mapped_column(Integer, default=0)
    market_code: Mapped[str] = mapped_column(String(8), default="US")
    query_context: Mapped[str] = mapped_column(String(255), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class JobHistory(Base):
    """16. job_history — Lịch sử tác vụ định kỳ, dọn cache 30 ngày và lỗi."""

    __tablename__ = "job_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    job_name: Mapped[str] = mapped_column(String(120), nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="success")
    details: Mapped[str] = mapped_column(Text, default="")
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class AppSetting(Base):
    """17. settings — Cấu hình ứng dụng, múi giờ hiển thị và trạng thái quyền."""

    __tablename__ = "settings"

    key: Mapped[str] = mapped_column(String(100), primary_key=True)
    value_json: Mapped[str] = mapped_column(Text, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
