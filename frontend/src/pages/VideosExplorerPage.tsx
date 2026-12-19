import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  ChevronRight,
  ExternalLink,
  Lightbulb,
  Search,
  User,
  X,
} from 'lucide-react';
import { api, VideoItem } from '../services/api';
import { MARKET_META, useAppContext } from '../context/AppContext';

const FORMAT_LABELS: Record<string, string> = {
  unconfirmed: 'Chưa xác nhận',
  confirmed_shorts: 'Shorts',
  confirmed_long: 'Video dài',
};

export const VideosExplorerPage: React.FC = () => {
  const { market, dataMode, bumpDataVersion } = useAppContext();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialQ = searchParams.get('q') || 'AI Cat Story';
  const [queryInput, setQueryInput] = useState(initialQ);
  const [appliedQuery, setAppliedQuery] = useState(initialQ);
  const [publishedRange, setPublishedRange] = useState('30d');
  const [order, setOrder] = useState('viewCount');
  const [duration, setDuration] = useState('any');
  const [formatTab, setFormatTab] = useState('all');

  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [statusMessage, setStatusMessage] = useState('');
  const [warningMsg, setWarningMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState<VideoItem | null>(null);

  const navigate = useNavigate();

  useEffect(() => {
    if (!selectedVideo) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedVideo(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedVideo]);

  useEffect(() => {
    const qParam = searchParams.get('q');
    if (qParam && qParam !== appliedQuery) {
      setQueryInput(qParam);
      setAppliedQuery(qParam);
    }
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .searchYouTube({
        q: appliedQuery,
        market,
        published_range: publishedRange,
        duration,
        order,
        confirmed_format: formatTab,
        data_mode: dataMode,
      })
      .then((res) => {
        if (!active) return;
        setVideos(res.videos || []);
        setStatusMessage(res.message || '');
        setWarningMsg(res.warning || null);
        bumpDataVersion();
      })
      .catch((err: any) => {
        if (active) setWarningMsg(err.message || 'Lỗi khi tìm kiếm video.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [appliedQuery, market, publishedRange, duration, order, formatTab, dataMode]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = queryInput.trim();
    setAppliedQuery(trimmed);
    setSearchParams(trimmed ? { q: trimmed } : {});
  };

  const handleUpdateFormat = async (
    video: VideoItem,
    nextFormat: 'unconfirmed' | 'confirmed_shorts' | 'confirmed_long'
  ) => {
    const updated = await api.setVideoFormat(video.video_id, nextFormat);
    setVideos((prev) => prev.map((v) => (v.video_id === updated.video_id ? updated : v)));
    if (selectedVideo?.video_id === updated.video_id) {
      setSelectedVideo(updated);
    }
  };

  const handleSaveVideo = async (video: VideoItem) => {
    await api.saveItem({
      item_type: 'video',
      item_id: video.video_id,
      label: video.title,
      subtitle: `${video.channel_title} · ${FORMAT_LABELS[video.confirmed_format]}`,
      market_code: market,
      research_status: 'reviewing',
      decision_label: 'Tham chiếu',
      metadata: {
        channel_id: video.channel_id,
        view_count: video.view_count,
        confirmed_format: video.confirmed_format,
      },
    });
    bumpDataVersion();
  };

  const handleQuickIdeaFromVideo = async (video: VideoItem) => {
    await api.createIdea({
      title: `Biến thể mới từ: ${video.title.slice(0, 80)}`,
      format_type: video.confirmed_format === 'confirmed_shorts' ? 'shorts' : 'long',
      target_market: market,
      source_inspiration: `${video.channel_title} (${video.video_id})`,
      hook_angle: 'Học cấu trúc mở đầu & đổi tình huống nhân vật chính',
      status: 'draft',
    });
    setSelectedVideo(null);
    navigate('/ideas');
  };

  return (
    <div className="space-y-5">
      {/* Header (PDF p.14) */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-content">Khám phá video</h1>
          <p className="mt-0.5 text-xs text-content-muted">
            {dataMode === 'demo'
              ? 'Ví dụ minh họa · Tìm bằng từ khóa mẫu để thử luồng nghiên cứu mà không tốn hạn mức'
              : `Kết nối YouTube Data API v3 · Thị trường ${MARKET_META[market].name}`}
          </p>
        </div>

        <a
          href="https://studio.youtube.com"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-card px-3.5 py-2 text-xs font-semibold text-content hover:border-primary/40"
        >
          Studio Research <ExternalLink className="h-3.5 w-3.5 text-primary" />
        </a>
      </div>

      {/* Search & Filters Card (Enter-only submission to protect 100/day search.list quota) */}
      <div className="rounded-2xl border border-line bg-card p-4 space-y-3">
        <form onSubmit={handleSearchSubmit} className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Nhập từ khóa và nhấn Enter hoặc nút Tìm kiếm..."
              className="w-full rounded-xl border border-line bg-elevated py-2 pl-9 pr-3 text-xs text-content placeholder:text-content-muted focus:border-primary focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="cursor-pointer rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-50"
          >
            {loading ? 'Đang tìm...' : 'Tìm kiếm'}
          </button>

          <a
            href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
              queryInput || appliedQuery
            )}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-elevated px-3.5 py-2 text-xs font-medium text-content-muted hover:text-content"
          >
            Tìm trên YouTube <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Ngày đăng video"
              value={publishedRange}
              onChange={(e) => setPublishedRange(e.target.value)}
              className="cursor-pointer rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-xs font-medium text-content"
            >
              <option value="24h">24 giờ qua</option>
              <option value="7d">7 ngày qua</option>
              <option value="30d">30 ngày qua</option>
              <option value="90d">90 ngày qua</option>
            </select>

            <select
              aria-label="Thứ tự sắp xếp"
              value={order}
              onChange={(e) => setOrder(e.target.value)}
              className="cursor-pointer rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-xs font-medium text-content"
            >
              <option value="viewCount">Nhiều lượt xem</option>
              <option value="date">Mới nhất</option>
              <option value="relevance">Liên quan</option>
            </select>

            <select
              aria-label="Bộ lọc thời lượng API"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="cursor-pointer rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-xs font-medium text-content"
              title="Bộ lọc thời lượng của API (dưới 4 phút không đồng nghĩa tất cả đều là Shorts)"
            >
              <option value="any">Mọi thời lượng</option>
              <option value="short">Thời lượng &lt; 4 phút</option>
              <option value="medium">Thời lượng 4–20 phút</option>
              <option value="long">Thời lượng &gt; 20 phút</option>
            </select>
          </div>

          {/* 3-State Confirmed Format Tabs (PLAN.md §5.5 & PDF p.14-15) */}
          <div className="inline-flex rounded-xl border border-line bg-elevated p-1">
            {[
              { key: 'all', label: 'Tất cả' },
              { key: 'confirmed_shorts', label: 'Shorts' },
              { key: 'confirmed_long', label: 'Video dài' },
              { key: 'unconfirmed', label: 'Chưa xác nhận' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFormatTab(tab.key)}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  formatTab === tab.key
                    ? 'bg-primary text-white'
                    : 'text-content-muted hover:text-content'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {warningMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-warning">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{warningMsg}</span>
        </div>
      )}

      {/* Results Header */}
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-content">
          Kết quả video ({videos.length})
        </span>
        <span className="text-content-muted">{statusMessage}</span>
      </div>

      {/* Video Cards Grid (PDF p.14) */}
      {videos.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-card p-10 text-center text-xs text-content-muted">
          {statusMessage || 'Không có video phù hợp với bộ lọc hiện tại.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {videos.map((v) => (
            <article
              key={v.video_id}
              className="flex flex-col justify-between overflow-hidden rounded-2xl border border-line bg-card transition-colors hover:border-primary/45"
            >
              <div>
                {/* Thumbnail with duration overlay */}
                <div
                  onClick={() => setSelectedVideo(v)}
                  className="relative aspect-video w-full cursor-pointer overflow-hidden bg-elevated"
                >
                  <img
                    src={v.thumbnail_url}
                    alt={v.title}
                    loading="lazy"
                    className={`h-full w-full ${
                      v.confirmed_format === 'confirmed_shorts'
                        ? 'object-contain bg-black/50'
                        : 'object-cover'
                    }`}
                  />
                  <span className="absolute bottom-2 right-2 rounded-md bg-black/80 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-white">
                    {v.duration_label}
                  </span>
                </div>

                <div className="p-4 space-y-2">
                  <button
                    type="button"
                    onClick={() => setSelectedVideo(v)}
                    className="line-clamp-2 cursor-pointer text-left text-sm font-bold text-content hover:text-primary"
                  >
                    {v.title}
                  </button>

                  <div className="flex items-center justify-between text-[11px] text-content-muted">
                    <span>
                      {v.view_count !== null
                        ? `${v.view_count.toLocaleString('vi-VN')} lượt xem`
                        : 'Ẩn lượt xem'}{' '}
                      · {v.published_at ? v.published_at.slice(0, 10) : '—'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSaveVideo(v)}
                      aria-label={`Lưu video ${v.title}`}
                      className="cursor-pointer rounded-md p-1 text-content-muted hover:bg-elevated hover:text-primary"
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Direct 1-click Channel link + 3-state format badge (PDF p.14) */}
              <div className="flex items-center justify-between border-t border-line/70 bg-elevated/40 px-4 py-2.5 text-xs">
                <button
                  type="button"
                  onClick={() => navigate(`/channels/${encodeURIComponent(v.channel_id)}`)}
                  className="inline-flex cursor-pointer items-center gap-1 font-semibold text-primary hover:underline truncate max-w-[65%]"
                >
                  <User className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{v.channel_title}</span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                </button>

                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    v.confirmed_format === 'confirmed_shorts'
                      ? 'bg-emerald-500/15 text-positive'
                      : v.confirmed_format === 'confirmed_long'
                      ? 'bg-primary/15 text-primary'
                      : 'bg-amber-500/15 text-warning'
                  }`}
                >
                  {FORMAT_LABELS[v.confirmed_format]}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Video Detail & Shorts/Long Format Confirmation Modal (PDF p.15) */}
      {selectedVideo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-line bg-card p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-content-muted">
                Chi tiết video công khai · {selectedVideo.source_mode === 'demo_seed' ? 'Dữ liệu mẫu' : 'YouTube API'}
              </span>
              <button
                type="button"
                onClick={() => setSelectedVideo(null)}
                className="cursor-pointer rounded-lg p-1 text-content-muted hover:bg-elevated"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative aspect-video overflow-hidden rounded-xl bg-elevated">
              <img
                src={selectedVideo.thumbnail_url}
                alt={selectedVideo.title}
                className="h-full w-full object-cover"
              />
              <span className="absolute bottom-2 right-2 rounded bg-black/80 px-2 py-0.5 font-mono text-xs text-white">
                {selectedVideo.duration_label}
              </span>
            </div>

            <div>
              <h2 className="text-base font-bold text-content">{selectedVideo.title}</h2>
              <div className="mt-2 flex flex-wrap gap-4 text-xs text-content-muted">
                <span>
                  <strong className="text-content">
                    {selectedVideo.view_count?.toLocaleString('vi-VN') ?? '—'}
                  </strong>{' '}
                  lượt xem
                </span>
                <span>
                  <strong className="text-content">
                    {selectedVideo.like_count?.toLocaleString('vi-VN') ?? '—'}
                  </strong>{' '}
                  thích
                </span>
                <span>
                  <strong className="text-content">
                    {selectedVideo.comment_count?.toLocaleString('vi-VN') ?? '—'}
                  </strong>{' '}
                  bình luận
                </span>
              </div>
              <p className="mt-1 text-[11px] text-content-muted">
                Ngày đăng: {selectedVideo.published_at ? selectedVideo.published_at.slice(0, 10) : '—'} ·
                Gợi ý khung hình: {selectedVideo.aspect_hint}
              </p>
            </div>

            {/* Manual 3-state format assignment (PDF p.15 Step 2 & 3) */}
            <div className="rounded-xl border border-line bg-elevated/70 p-3 space-y-2">
              <p className="text-xs font-semibold text-content">
                Xác nhận định dạng (Shorts vs Video dài)
              </p>
              <p className="text-[11px] text-content-muted">
                Video ngang 2 phút vẫn có thể là video thường; Shorts có thể dài tới 3 phút. Giữ
                &ldquo;Chưa xác nhận&rdquo; nếu chưa kiểm tra trên YouTube / Studio.
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['unconfirmed', 'Chưa xác nhận'],
                    ['confirmed_shorts', 'Shorts đã xác nhận'],
                    ['confirmed_long', 'Video dài đã xác nhận'],
                  ] as const
                ).map(([code, label]) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => handleUpdateFormat(selectedVideo, code)}
                    className={`cursor-pointer rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                      selectedVideo.confirmed_format === code
                        ? 'bg-primary text-white'
                        : 'border border-line bg-card text-content-muted hover:text-content'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const cid = selectedVideo.channel_id;
                setSelectedVideo(null);
                navigate(`/channels/${encodeURIComponent(cid)}`);
              }}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-xs font-semibold text-white hover:bg-primary-hover"
            >
              Xem kênh {selectedVideo.channel_title} <ArrowRight className="h-4 w-4" />
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveVideo(selectedVideo)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-line bg-elevated px-3.5 py-2 text-xs font-semibold text-content"
                >
                  <Bookmark className="h-3.5 w-3.5" /> Lưu
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickIdeaFromVideo(selectedVideo)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary/15 px-3.5 py-2 text-xs font-semibold text-primary"
                >
                  <Lightbulb className="h-3.5 w-3.5" /> + Thêm ý tưởng
                </button>
              </div>

              <a
                href={selectedVideo.youtube_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-content-muted hover:text-primary"
              >
                Mở YouTube <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
