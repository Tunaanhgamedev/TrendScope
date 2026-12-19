import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  ChevronRight,
  ExternalLink,
  Globe2,
  Lightbulb,
  PlaySquare,
  Plus,
  Sliders,
  Users,
} from 'lucide-react';
import { api, KeywordTrendItem } from '../services/api';
import { MARKET_META, TIMEFRAME_META, TimeframeCode, useAppContext } from '../context/AppContext';
import { InterestLineChart } from '../charts/InterestLineChart';
import { GrowthBadge } from '../components/common/GrowthBadge';

export const KeywordDetailPage: React.FC = () => {
  const { keywordId } = useParams<{ keywordId: string }>();
  const { market, timeframe, setTimeframe, dataMode, dataVersion, bumpDataVersion } =
    useAppContext();

  const [detail, setDetail] = useState<KeywordTrendItem | null>(null);
  const [quickIdeaOpen, setQuickIdeaOpen] = useState(false);
  const [ideaTitle, setIdeaTitle] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    if (!keywordId) return;
    api
      .getKeywordDetail(Number(keywordId), market, dataMode)
      .then((res) => setDetail(res))
      .catch(() => undefined);
  }, [keywordId, market, dataMode, dataVersion]);

  if (!detail) {
    return (
      <div className="rounded-2xl border border-line bg-card p-8 text-center text-xs text-content-muted">
        Đang tải hồ sơ từ khóa...
      </div>
    );
  }

  const handleSave = async () => {
    await api.saveItem({
      item_type: 'keyword',
      item_id: detail.keyword,
      label: detail.keyword,
      subtitle: `${detail.category} · ${MARKET_META[market].name}`,
      market_code: market,
      research_status: detail.is_breakout ? 'potential' : 'reviewing',
      decision_label: detail.is_breakout ? 'Thử nghiệm' : 'Theo dõi',
    });
    bumpDataVersion();
  };

  const handleAddQuickIdea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ideaTitle.trim()) return;
    await api.createIdea({
      niche_id: detail.niches[0]?.id ?? null,
      title: ideaTitle.trim(),
      format_type: 'shorts',
      target_market: market,
      source_inspiration: `Từ khóa: ${detail.keyword}`,
      status: 'draft',
    });
    setIdeaTitle('');
    setQuickIdeaOpen(false);
    navigate('/ideas');
  };

  const primaryNiche = detail.niches[0];

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={() => navigate('/keywords')}
        className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-content-muted hover:text-primary"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Từ khóa
      </button>

      {/* Header Row (PDF p.12: Hồ sơ AI Cat Story -> Tìm video / Khám phá kênh) */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-content">{detail.keyword}</h1>
          <p className="mt-1 text-xs text-content-muted">
            {detail.category} · {MARKET_META[market].name} ·{' '}
            {TIMEFRAME_META.find((t) => t.code === timeframe)?.label}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSave}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
              detail.is_saved
                ? 'border-primary/50 bg-primary/15 text-primary'
                : 'border-line bg-card text-content hover:border-primary/40'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            {detail.is_saved ? 'Đã lưu' : 'Lưu'}
          </button>

          <button
            type="button"
            onClick={() => navigate(`/videos?q=${encodeURIComponent(detail.keyword)}`)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            <PlaySquare className="h-3.5 w-3.5" />
            Tìm video
          </button>

          <button
            type="button"
            onClick={() => navigate(`/channels?q=${encodeURIComponent(detail.keyword)}`)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-line bg-card px-3.5 py-2 text-xs font-semibold text-content hover:border-primary/40"
          >
            <Users className="h-3.5 w-3.5" />
            Khám phá kênh
          </button>
        </div>
      </div>

      {/* Chart (8 cols) + Search Signals Card (4 cols) — PDF p.12 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="rounded-2xl border border-line bg-card p-5 lg:col-span-8">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-content">Mức độ quan tâm</h2>
            <select
              aria-label="Kỳ biểu đồ"
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value as TimeframeCode)}
              className="cursor-pointer rounded-lg border border-line bg-elevated px-2.5 py-1 text-xs font-medium text-content"
            >
              {TIMEFRAME_META.map((tf) => (
                <option key={tf.code} value={tf.code}>
                  {tf.label}
                </option>
              ))}
            </select>
          </div>

          <InterestLineChart
            series={[{ name: detail.keyword, points: detail.sparkline }]}
            height={255}
          />
        </section>

        <section className="flex flex-col justify-between rounded-2xl border border-line bg-card p-5 lg:col-span-4">
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-content">Tín hiệu tìm kiếm</h2>

            <div className="space-y-3 border-b border-line pb-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-content-muted">Tăng trưởng</span>
                <GrowthBadge
                  isBreakout={detail.is_breakout}
                  growthPercent={detail.growth_percent}
                  rawLabel={detail.raw_growth_label}
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-content-muted">Mức Top</span>
                <span className="font-bold text-content">
                  {detail.top_index !== null ? detail.top_index : '—'}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-content-muted">Điểm xu hướng</span>
                <span className="text-sm font-bold text-primary">
                  {detail.trend.score !== null ? `${detail.trend.score.toFixed(1)} / 100` : '— / 100'}
                </span>
              </div>
            </div>

            {/* 4 Trend Score Components G, I, P, M */}
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-lg bg-elevated p-2">
                <span className="text-content-muted">Tăng trưởng (35%)</span>
                <p className="mt-0.5 font-semibold text-content">
                  {detail.trend.components.G ?? '—'}
                </p>
              </div>
              <div className="rounded-lg bg-elevated p-2">
                <span className="text-content-muted">Quan tâm 7d (25%)</span>
                <p className="mt-0.5 font-semibold text-content">
                  {detail.trend.components.I ?? '—'}
                </p>
              </div>
              <div className="rounded-lg bg-elevated p-2">
                <span className="text-content-muted">Độ bền 8w (25%)</span>
                <p className="mt-0.5 font-semibold text-content">
                  {detail.trend.components.P ?? '—'}
                </p>
              </div>
              <div className="rounded-lg bg-elevated p-2">
                <span className="text-content-muted">Động lượng (15%)</span>
                <p className="mt-0.5 font-semibold text-content">
                  {detail.trend.components.M ?? '—'}
                </p>
              </div>
            </div>

            <p className="text-[11px] leading-relaxed text-content-muted">
              {detail.trend.score !== null
                ? `${detail.trend.rating_label} · ${detail.trend.rating_action}`
                : 'Cần chuỗi thời gian đủ tuần và dữ liệu tăng trưởng cùng nhóm để tổng hợp điểm xu hướng.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              navigate(
                `/markets?topic=${encodeURIComponent(primaryNiche?.slug || 'ai-cat-stories')}`
              )
            }
            className="mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-line bg-elevated py-2.5 text-xs font-semibold text-content hover:border-primary/40"
          >
            <Globe2 className="h-4 w-4 text-primary" />
            So sánh thị trường
          </button>
        </section>
      </div>

      {/* Sibling Niche Suggestions & Next Hypothesis Actions (PDF p.12 bottom) */}
      <section className="rounded-2xl border border-line bg-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-content">Gợi ý cùng ngách & Giả thuyết thử nghiệm</h2>
            <p className="text-[11px] text-content-muted">
              Mở ngách đã liên kết, chấm khả năng tự sản xuất hoặc lưu ngay ý tưởng video đầu tiên
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/niches')}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary/15 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary hover:text-white transition-colors"
          >
            <Plus className="h-3.5 w-3.5" /> Bản đồ ngách
          </button>
        </div>

        {/* Linked niches + sibling keywords */}
        <div className="flex flex-wrap gap-2">
          {detail.niches.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => navigate(`/niches/${n.id}`)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary"
            >
              Ngách: {n.name} <ChevronRight className="h-3.5 w-3.5" />
            </button>
          ))}
          {(detail.related_keywords || []).map((rk) => (
            <button
              key={rk.keyword_id}
              type="button"
              onClick={() => navigate(`/keywords/${rk.keyword_id}`)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-line bg-elevated px-3 py-1.5 text-xs font-medium text-content hover:border-primary/40"
            >
              {rk.keyword} <ChevronRight className="h-3.5 w-3.5 text-content-muted" />
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          {primaryNiche && (
            <button
              type="button"
              onClick={() => navigate(`/niches/${primaryNiche.id}?tab=feasibility`)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-line bg-elevated px-3.5 py-2 text-xs font-semibold text-content hover:border-primary/40"
            >
              <Sliders className="h-3.5 w-3.5 text-primary" />
              Đánh giá khả năng sản xuất
            </button>
          )}

          <button
            type="button"
            onClick={() => setQuickIdeaOpen((o) => !o)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            <Lightbulb className="h-3.5 w-3.5" />
            + Thêm ý tưởng
          </button>

          <a
            href={`https://www.youtube.com/results?search_query=${encodeURIComponent(detail.keyword)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-elevated px-3.5 py-2 text-xs font-medium text-content-muted hover:text-content"
          >
            Tìm trên YouTube <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        {quickIdeaOpen && (
          <form onSubmit={handleAddQuickIdea} className="flex gap-2 pt-2">
            <input
              type="text"
              value={ideaTitle}
              onChange={(e) => setIdeaTitle(e.target.value)}
              placeholder={`Nhập nhanh ý tưởng video từ "${detail.keyword}"...`}
              className="flex-1 rounded-xl border border-line bg-elevated px-3 py-2 text-xs text-content focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              className="cursor-pointer rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white"
            >
              Lưu ý tưởng
            </button>
          </form>
        )}
      </section>
    </div>
  );
};
