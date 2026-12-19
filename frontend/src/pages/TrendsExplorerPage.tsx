import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  FileSpreadsheet,
  GitCompare,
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
import { GrowthBadge } from '../components/common/GrowthBadge';
import { Sparkline } from '../components/common/Sparkline';

const FILTER_TABS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'rising', label: 'Đang tăng' },
  { key: 'breakout', label: 'Đột phá' },
  { key: 'top', label: 'Hàng đầu' },
];

export const TrendsExplorerPage: React.FC = () => {
  const {
    market,
    timeframe,
    setTimeframe,
    dataMode,
    setIsCsvModalOpen,
    dataVersion,
    bumpDataVersion,
  } = useAppContext();

  const [items, setItems] = useState<KeywordTrendItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [imports, setImports] = useState<any[]>([]);
  const [showImports, setShowImports] = useState(false);

  const [queryInput, setQueryInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [category, setCategory] = useState('all');
  const [sortBy, setSortBy] = useState('growth');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const navigate = useNavigate();

  useEffect(() => {
    api
      .getTrends({
        market,
        filter_type: filterType,
        category,
        sort_by: sortBy,
        q: appliedQuery,
        data_mode: dataMode,
      })
      .then((res) => {
        setItems(res.items);
        setCategories(res.categories);
      })
      .catch(() => undefined);

    api
      .listTrendImports(market, dataMode)
      .then((res) => setImports(res.imports))
      .catch(() => undefined);
  }, [market, filterType, category, sortBy, appliedQuery, dataMode, dataVersion]);

  const toggleCheckbox = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 5 ? [...prev, id] : prev
    );
  };

  const handleSaveFilter = async () => {
    const label = `${MARKET_META[market].badge} · ${filterType} · ${appliedQuery || category}`;
    await api.saveKeywordFilter({
      name: label,
      market_code: market,
      timeframe,
      filter_type: filterType,
      category,
      query: appliedQuery,
    });
    setSavedNotice(`Đã lưu bộ lọc "${label}" vào màn hình Từ khóa.`);
    setTimeout(() => setSavedNotice(null), 3500);
  };

  const handleDeleteImport = async (importId: number) => {
    await api.deleteTrendImport(importId);
    bumpDataVersion();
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
          <h1 className="text-2xl font-bold tracking-tight text-content">Khám phá xu hướng</h1>
          <p className="mt-0.5 text-xs text-content-muted">
            {dataMode === 'demo' ? 'Dữ liệu mẫu' : 'Dữ liệu thật'} · Thị trường{' '}
            {MARKET_META[market].name} · Tách riêng mức phổ biến (Top) và tốc độ tăng (Rising / Đột phá)
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowImports((s) => !s)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-line bg-card px-3 py-2 text-xs font-medium text-content-muted hover:border-primary/40 hover:text-content"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-primary" />
            Lô CSV ({imports.length})
          </button>

          <select
            aria-label="Kỳ xu hướng"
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
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            <Upload className="h-3.5 w-3.5" />
            Nhập CSV
          </button>
        </div>
      </div>

      {/* Imported CSV batch manager drawer (PDF p.7 Step 4) */}
      {showImports && (
        <div className="rounded-2xl border border-line bg-card p-4">
          <h2 className="text-xs font-semibold text-content">
            Các lô CSV Google Trends đang nạp ({MARKET_META[market].name})
          </h2>
          {imports.length === 0 ? (
            <p className="mt-2 text-xs text-content-muted">Chưa có tệp CSV nào trong không gian này.</p>
          ) : (
            <div className="mt-3 divide-y divide-line/60">
              {imports.map((imp) => (
                <div key={imp.id} className="flex items-center justify-between py-2 text-xs">
                  <div>
                    <span className="font-semibold text-content">{imp.filename}</span>
                    <span className="ml-2 text-content-muted">
                      {imp.csv_type} · {imp.row_count} dòng · Nhóm: {imp.comparison_group}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteImport(imp.id)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-negative hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Xóa lô
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Search & Filter Controls Card (PDF p.9) */}
      <div className="rounded-2xl border border-line bg-card p-4 space-y-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setAppliedQuery(queryInput);
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Nhập từ khóa để lọc..."
              className="w-full rounded-xl border border-line bg-elevated py-2 pl-9 pr-3 text-xs text-content placeholder:text-content-muted focus:border-primary focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary/20 px-4 py-2 text-xs font-semibold text-primary hover:bg-primary hover:text-white transition-colors"
          >
            Khám phá <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterType(tab.key)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  filterType === tab.key
                    ? 'bg-primary text-white'
                    : 'bg-elevated text-content-muted hover:text-content'
                }`}
              >
                {tab.label}
              </button>
            ))}

            <button
              type="button"
              onClick={handleSaveFilter}
              className="ml-1 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-elevated px-3 py-1.5 text-xs font-medium text-content-muted hover:border-primary/40 hover:text-content"
            >
              <Bookmark className="h-3.5 w-3.5" />
              Lưu bộ lọc
            </button>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Lọc theo chủ đề"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="cursor-pointer rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-xs font-medium text-content"
            >
              <option value="all">Mọi chủ đề</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              aria-label="Thứ tự sắp xếp"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="cursor-pointer rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-xs font-medium text-content"
            >
              <option value="growth">Tăng trưởng</option>
              <option value="top">Mức Top</option>
              <option value="score">Điểm xu hướng</option>
            </select>
          </div>
        </div>

        {savedNotice && (
          <p className="text-xs font-medium text-positive">{savedNotice}</p>
        )}
      </div>

      {/* Trends Table (PDF p.9) */}
      <section className="rounded-2xl border border-line bg-card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-content">{items.length} từ khóa</span>
          <div className="flex items-center gap-3">
            <span className="text-[11px] text-content-muted">
              Chọn tối đa 5 chuỗi cùng nhóm để so sánh ({selectedIds.length}/5)
            </span>
            {selectedIds.length >= 2 && (
              <button
                type="button"
                onClick={() => navigate(`/keywords?compare=${selectedIds.join(',')}`)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-hover"
              >
                <GitCompare className="h-3.5 w-3.5" />
                So sánh {selectedIds.length} từ khóa
              </button>
            )}
          </div>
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
              {items.map((item) => {
                const checked = selectedIds.includes(item.keyword_id);
                return (
                  <tr key={item.keyword_id} className="hover:bg-elevated/60">
                    <td className="py-3 pr-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCheckbox(item.keyword_id)}
                        aria-label={`Chọn ${item.keyword} để so sánh`}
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
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
