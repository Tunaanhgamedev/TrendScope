import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  ChevronRight,
  Flame,
  KeyRound,
  Layers,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { api, KeywordTrendItem } from '../services/api';
import {
  MARKET_META,
  TIMEFRAME_META,
  TimeframeCode,
  useAppContext,
} from '../context/AppContext';
import { InterestLineChart } from '../charts/InterestLineChart';
import { GrowthBadge } from '../components/common/GrowthBadge';
import { Sparkline } from '../components/common/Sparkline';

export const DashboardPage: React.FC = () => {
  const {
    market,
    timeframe,
    setTimeframe,
    dataMode,
    setIsCsvModalOpen,
    dataVersion,
    bumpDataVersion,
  } = useAppContext();

  const [data, setData] = useState<any | null>(null);
  const [sortBy, setSortBy] = useState<'growth' | 'top' | 'score'>('growth');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getDashboard(market, timeframe, dataMode)
      .then((res) => {
        if (active) setData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [market, timeframe, dataMode, dataVersion]);

  const handleToggleSaveKeyword = async (item: KeywordTrendItem) => {
    await api.saveItem({
      item_type: 'keyword',
      item_id: item.keyword,
      label: item.keyword,
      subtitle: `${item.category} · ${MARKET_META[market].name}`,
      market_code: market,
      research_status: item.is_breakout ? 'potential' : 'new',
      decision_label: item.is_breakout ? 'Thử nghiệm' : 'Theo dõi',
      metadata: {
        keyword_id: item.keyword_id,
        is_breakout: item.is_breakout,
        growth_percent: item.growth_percent,
      },
    });
    bumpDataVersion();
  };

  const keywords: KeywordTrendItem[] = [...(data?.top_keywords || [])].sort((a, b) => {
    if (sortBy === 'top') return (b.top_index ?? -1) - (a.top_index ?? -1);
    if (sortBy === 'score') return (b.trend.score ?? -1) - (a.trend.score ?? -1);
    const ga = a.is_breakout ? 1e9 : a.growth_percent ?? -1e9;
    const gb = b.is_breakout ? 1e9 : b.growth_percent ?? -1e9;
    return gb - ga;
  });

  const kpis = data?.kpis || {
    total_keywords: 0,
    rising_keywords: 0,
    breakout_keywords: 0,
    saved_count: 0,
  };

  return (
    <div className="space-y-6">
      {/* Header Row (PDF p.8) */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-content">Tổng quan</h1>
          <p className="mt-0.5 text-xs text-content-muted">
            Xu hướng tìm kiếm trên YouTube tại {MARKET_META[market].name} ·{' '}
            {dataMode === 'demo' ? 'Dữ liệu mẫu' : 'Không gian thật'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            aria-label="Chọn kỳ phân tích"
            value={timeframe}
            onChange={(e) => setTimeframe(e.target.value as TimeframeCode)}
            className="cursor-pointer rounded-xl border border-line bg-card px-3 py-2 text-xs font-medium text-content focus:border-primary focus:outline-none"
          >
            {TIMEFRAME_META.map((tf) => (
              <option key={tf.code} value={tf.code}>
                {tf.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setIsCsvModalOpen(true)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-primary-hover"
          >
            <Upload className="h-3.5 w-3.5" />
            Nhập CSV
          </button>
        </div>
      </div>

      {/* 4 KPI Cards (PDF p.8) */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-line bg-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-content-muted">Tổng từ khóa</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <KeyRound className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-content">
            {loading ? '...' : kpis.total_keywords}
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-content-muted">Đang tăng</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-positive">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-content">
            {loading ? '...' : kpis.rising_keywords}
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-content-muted">Đột phá</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-warning">
              <Flame className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-content">
            {loading ? '...' : kpis.breakout_keywords}
          </p>
        </div>

        <div
          onClick={() => navigate('/saved')}
          className="cursor-pointer rounded-2xl border border-line bg-card p-4 transition-colors hover:border-primary/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-content-muted">Đã lưu</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-info">
              <Bookmark className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-content">
            {loading ? '...' : kpis.saved_count}
          </p>
        </div>
      </div>

      {/* Main Chart (8 cols) + Featured Niches (4 cols) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="rounded-2xl border border-line bg-card p-5 lg:col-span-8">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-content">Mức độ quan tâm</h2>
              <p className="text-[11px] text-content-muted">
                Google Trends · Bấm vào tên từ khóa để ẩn hoặc hiện từng đường
              </p>
            </div>
            <span className="rounded-lg bg-elevated px-2.5 py-1 text-[11px] font-medium text-content-muted">
              Thang 0–100
            </span>
          </div>
          <InterestLineChart series={data?.chart_series || []} height={260} />
        </section>

        <section className="rounded-2xl border border-line bg-card p-5 lg:col-span-4">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-content">Ngách nổi bật</h2>
            <button
              type="button"
              onClick={() => navigate('/niches')}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              Bản đồ <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-2.5">
            {(data?.featured_niches || []).map((n: any) => (
              <button
                key={n.niche_id}
                type="button"
                onClick={() => navigate(`/niches/${n.niche_id}`)}
                className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-elevated/60 p-3 text-left transition-colors hover:border-primary/40 hover:bg-elevated"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                    <Layers className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-content">{n.niche_name}</p>
                    <p className="truncate text-[11px] text-content-muted">{n.sample_keyword}</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <GrowthBadge
                    isBreakout={n.is_breakout}
                    growthPercent={n.growth_percent}
                    rawLabel={n.raw_growth_label}
                  />
                  <ChevronRight className="h-3.5 w-3.5 text-content-muted" />
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Bottom Featured Keywords Table (PDF p.8) */}
      <section className="rounded-2xl border border-line bg-card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-content">Từ khóa nổi bật</h2>
            <p className="text-[11px] text-content-muted">
              Chọn một dòng để mở hồ sơ chủ đề, xem video và kênh liên quan
            </p>
          </div>
          <div className="flex items-center gap-3">
            <select
              aria-label="Sắp xếp bảng từ khóa"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="cursor-pointer rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-xs font-medium text-content focus:border-primary focus:outline-none"
            >
              <option value="growth">Tăng trưởng</option>
              <option value="top">Mức Top</option>
              <option value="score">Điểm xu hướng</option>
            </select>
            <button
              type="button"
              onClick={() => navigate('/trends')}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              Xem tất cả <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {keywords.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line bg-elevated/40 p-8 text-center text-xs text-content-muted">
            Chưa có dữ liệu Google Trends trong không gian này. Hãy bấm <strong>Nhập CSV</strong>{' '}
            hoặc chuyển sang <strong>Dữ liệu mẫu</strong> ở góc trên để khám phá thử.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-content-muted">
                  <th className="py-2.5 pr-3">#</th>
                  <th className="py-2.5 pr-4">Từ khóa</th>
                  <th className="py-2.5 pr-4">Chủ đề</th>
                  <th className="py-2.5 pr-4">Tăng trưởng</th>
                  <th className="py-2.5 pr-4">Mức Top</th>
                  <th className="py-2.5 pr-4">Biến động</th>
                  <th className="py-2.5 pr-4">Điểm</th>
                  <th className="py-2.5 text-right">Lưu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {keywords.map((item, index) => (
                  <tr
                    key={item.keyword_id}
                    className="group transition-colors hover:bg-elevated/60"
                  >
                    <td className="py-3 pr-3 font-mono text-[11px] text-content-muted">
                      {String(index + 1).padStart(2, '0')}
                    </td>
                    <td className="py-3 pr-4">
                      <button
                        type="button"
                        onClick={() => navigate(`/keywords/${item.keyword_id}`)}
                        className="cursor-pointer font-semibold text-content group-hover:text-primary"
                      >
                        {item.keyword}
                      </button>
                    </td>
                    <td className="py-3 pr-4">
                      <span className="rounded-md bg-elevated px-2 py-0.5 text-[11px] font-medium text-content-muted">
                        {item.category}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      <GrowthBadge
                        isBreakout={item.is_breakout}
                        growthPercent={item.growth_percent}
                        rawLabel={item.raw_growth_label}
                      />
                    </td>
                    <td className="py-3 pr-4 font-semibold text-content">
                      {item.top_index !== null ? item.top_index : '—'}
                    </td>
                    <td className="py-3 pr-4">
                      <Sparkline
                        points={item.sparkline}
                        color={item.is_breakout ? '#34D399' : '#8B7CFF'}
                      />
                    </td>
                    <td className="py-3 pr-4 font-semibold text-content">
                      {item.trend.score !== null ? item.trend.score.toFixed(1) : '—'}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleSaveKeyword(item)}
                        aria-label={`Lưu từ khóa ${item.keyword}`}
                        className={`cursor-pointer rounded-lg p-1.5 transition-colors ${
                          item.is_saved
                            ? 'bg-primary/15 text-primary'
                            : 'text-content-muted hover:bg-elevated hover:text-content'
                        }`}
                      >
                        <Bookmark className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
