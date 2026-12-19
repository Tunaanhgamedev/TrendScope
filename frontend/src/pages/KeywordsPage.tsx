import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  Clock,
  Search,
  Trash2,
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

export const KeywordsPage: React.FC = () => {
  const {
    market,
    timeframe,
    setTimeframe,
    dataMode,
    setIsCsvModalOpen,
    dataVersion,
    bumpDataVersion,
  } = useAppContext();

  const [searchParams, setSearchParams] = useSearchParams();
  const initialQ = searchParams.get('q') || '';
  const initialCompare = (searchParams.get('compare') || '')
    .split(',')
    .map((s) => Number(s))
    .filter((n) => !Number.isNaN(n) && n > 0);

  const [queryInput, setQueryInput] = useState(initialQ);
  const [items, setItems] = useState<KeywordTrendItem[]>([]);
  const [savedFilters, setSavedFilters] = useState<any[]>([]);
  const [recentHistory, setRecentHistory] = useState<any[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>(initialCompare);
  const [compareSeries, setCompareSeries] = useState<{ name: string; points: any[] }[]>([]);
  const [compareError, setCompareError] = useState<string | null>(null);

  const navigate = useNavigate();

  useEffect(() => {
    setQueryInput(searchParams.get('q') || '');
  }, [searchParams]);

  useEffect(() => {
    api
      .getKeywords(market, searchParams.get('q') || '', dataMode)
      .then((res) => {
        setItems(res.items);
        setSavedFilters(res.saved_filters || []);
        setRecentHistory(res.recent_history || []);
        // Default select top 3 comparable series when entering page without selection
        if (selectedIds.length === 0) {
          const withSeries = res.items.filter((it) => it.sparkline.length > 0 && it.series_comparison_group);
          if (withSeries.length >= 2) {
            const firstGroup = withSeries[0].series_comparison_group;
            const sameGroup = withSeries
              .filter((it) => it.series_comparison_group === firstGroup)
              .slice(0, 3)
              .map((it) => it.keyword_id);
            setSelectedIds(sameGroup);
          }
        }
      })
      .catch(() => undefined);
  }, [market, searchParams, dataMode, dataVersion]);

  useEffect(() => {
    if (selectedIds.length === 0) {
      setCompareSeries([]);
      setCompareError(null);
      return;
    }
    api
      .compareKeywords(selectedIds, market, dataMode)
      .then((res) => {
        setCompareError(null);
        setCompareSeries(
          (res.series || []).map((s: any) => ({
            name: s.keyword,
            points: s.points,
          }))
        );
      })
      .catch((err: any) => {
        setCompareSeries([]);
        setCompareError(err.message || 'Không thể so sánh các từ khóa đã chọn.');
      });
  }, [selectedIds, market, dataMode]);

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 5 ? [...prev, id] : prev
    );
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = queryInput.trim();
    if (q) {
      setSearchParams({ q });
    } else {
      setSearchParams({});
    }
  };

  const handleClearHistory = async () => {
    await api.clearKeywordHistory(market);
    setRecentHistory([]);
  };

  const handleSaveKeyword = async (item: KeywordTrendItem) => {
    await api.saveItem({
      item_type: 'keyword',
      item_id: item.keyword,
      label: item.keyword,
      subtitle: `${item.category} · ${MARKET_META[market].name}`,
      market_code: market,
      research_status: item.is_breakout ? 'potential' : 'new',
      decision_label: item.is_breakout ? 'Thử nghiệm' : 'Theo dõi',
    });
    bumpDataVersion();
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-content">Nghiên cứu từ khóa</h1>
          <p className="mt-0.5 text-xs text-content-muted">
            {dataMode === 'demo' ? 'Dữ liệu mẫu' : 'Dữ liệu thật'} · Đối chiếu tối đa 5 từ khóa xuất
            chung một tệp thời gian tại {MARKET_META[market].name}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            aria-label="Chọn kỳ"
            value={timeframe}
            onChange={(e) => setTimeframe(e.target.value as TimeframeCode)}
            className="cursor-pointer rounded-xl border border-line bg-card px-3 py-2 text-xs font-medium text-content"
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
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            <Upload className="h-3.5 w-3.5" />
            Nhập CSV
          </button>
        </div>
      </div>

      {/* Search + History + Saved Filters */}
      <div className="rounded-2xl border border-line bg-card p-4 space-y-3">
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Nhập từ khóa để tra cứu hoặc nhấn Enter..."
              className="w-full rounded-xl border border-line bg-elevated py-2 pl-9 pr-3 text-xs text-content placeholder:text-content-muted focus:border-primary focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            Khám phá <ArrowRight className="h-3.5 w-3.5" />
          </button>
          {queryInput && (
            <button
              type="button"
              onClick={() => navigate(`/videos?q=${encodeURIComponent(queryInput.trim())}`)}
              className="cursor-pointer rounded-xl border border-line bg-elevated px-3 py-2 text-xs font-medium text-content hover:border-primary/40"
            >
              Tìm video YouTube →
            </button>
          )}
        </form>

        {/* Recent topic history (up to 6 per scope — PDF p.28) */}
        {recentHistory.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] text-content-muted">
                <Clock className="h-3 w-3" /> Xem gần đây:
              </span>
              {recentHistory.map((h) => (
                <button
                  key={h.keyword_id}
                  type="button"
                  onClick={() => navigate(`/keywords/${h.keyword_id}`)}
                  className="cursor-pointer rounded-full border border-line bg-elevated px-2.5 py-0.5 text-[11px] font-medium text-content hover:border-primary/40"
                >
                  {h.keyword}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleClearHistory}
              className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-content-muted hover:text-negative"
            >
              <Trash2 className="h-3 w-3" /> Xóa lịch sử
            </button>
          </div>
        )}

        {savedFilters.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[11px] text-content-muted">Bộ lọc đã lưu:</span>
            {savedFilters.map((f, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSearchParams(f.query ? { q: f.query } : {})}
                className="cursor-pointer rounded-lg bg-primary/15 px-2.5 py-0.5 text-[11px] font-medium text-primary"
              >
                {f.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Keyword Comparison Chart Card (PDF p.10) */}
      <section className="rounded-2xl border border-line bg-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-content">So sánh từ khóa</h2>
            <p className="text-[11px] text-content-muted">
              Các đường sử dụng chung một thang đo 0–100 khi được xuất cùng một tệp Google Trends
            </p>
          </div>
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="cursor-pointer text-xs font-semibold text-primary hover:underline"
            >
              Bỏ chọn ({selectedIds.length})
            </button>
          )}
        </div>

        {compareError ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-warning">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">Chặn so sánh khác nhóm chuẩn hóa</p>
              <p className="mt-0.5 text-content-muted">{compareError}</p>
            </div>
          </div>
        ) : (
          <InterestLineChart
            series={compareSeries}
            height={250}
            emptyMessage="Đánh dấu từ 1 đến 5 ô bên trái bảng từ khóa (có chuỗi thời gian cùng nhóm) để vẽ biểu đồ đối chiếu."
          />
        )}
      </section>

      {/* Selectable Keyword Table */}
      <section className="rounded-2xl border border-line bg-card p-5">
        <div className="mb-3 flex items-center justify-between text-xs">
          <span className="font-semibold text-content">{items.length} từ khóa</span>
          <span className="text-[11px] text-content-muted">
            Chọn tối đa 5 chuỗi cùng nhóm để so sánh
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-content-muted">
                <th className="py-2.5 pr-3">Chọn</th>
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
              {items.map((item) => (
                <tr key={item.keyword_id} className="hover:bg-elevated/60">
                  <td className="py-3 pr-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(item.keyword_id)}
                      onChange={() => toggleSelect(item.keyword_id)}
                      aria-label={`Chọn ${item.keyword}`}
                      className="h-4 w-4 cursor-pointer rounded border-line accent-primary"
                    />
                  </td>
                  <td className="py-3 pr-4">
                    <button
                      type="button"
                      onClick={() => navigate(`/keywords/${item.keyword_id}`)}
                      className="cursor-pointer font-semibold text-content hover:text-primary"
                    >
                      {item.keyword}
                    </button>
                  </td>
                  <td className="py-3 pr-4">
                    <span className="rounded-md bg-elevated px-2 py-0.5 text-[11px] text-content-muted">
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
                      onClick={() => handleSaveKeyword(item)}
                      aria-label={`Lưu ${item.keyword}`}
                      className={`cursor-pointer rounded-lg p-1.5 ${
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
      </section>
    </div>
  );
};
