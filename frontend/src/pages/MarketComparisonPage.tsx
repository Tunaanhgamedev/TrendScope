import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, ExternalLink, Info, PlaySquare, RefreshCw } from 'lucide-react';
import { api } from '../services/api';
import {
  MarketCode,
  TIMEFRAME_META,
  TimeframeCode,
  useAppContext,
} from '../context/AppContext';
import { GrowthBadge } from '../components/common/GrowthBadge';
import { Sparkline } from '../components/common/Sparkline';

const COLUMN_ACCENT: Record<string, string> = {
  US: '#8B7CFF',
  VN: '#34D399',
  JP: '#F59E0B',
};

export const MarketComparisonPage: React.FC = () => {
  const { timeframe, setTimeframe, setMarket, dataMode, dataVersion } = useAppContext();
  const [searchParams] = useSearchParams();
  const initialTopic = searchParams.get('topic') || 'ai-cat-stories';

  const [topicSlug, setTopicSlug] = useState(initialTopic);
  const [presets, setPresets] = useState<any[]>([]);
  const [columns, setColumns] = useState<any[]>([]);
  const [disclaimer, setDisclaimer] = useState('');
  const [customQueries, setCustomQueries] = useState<Record<string, string>>({
    US: '',
    VN: '',
    JP: '',
  });

  const navigate = useNavigate();

  const fetchComparison = (slug: string, overrides?: Record<string, string>) => {
    const q = overrides ?? customQueries;
    api
      .compareMarkets({
        topic_slug: slug,
        us_query: q.US || '',
        vn_query: q.VN || '',
        jp_query: q.JP || '',
        data_mode: dataMode,
      })
      .then((res) => {
        setPresets(res.presets || []);
        setColumns(res.columns || []);
        setDisclaimer(res.disclaimer || '');
        const nextQueries: Record<string, string> = { US: '', VN: '', JP: '' };
        (res.columns || []).forEach((col: any) => {
          nextQueries[col.market_code] = col.query;
        });
        setCustomQueries(nextQueries);
      })
      .catch(() => undefined);
  };

  useEffect(() => {
    fetchComparison(topicSlug, { US: '', VN: '', JP: '' });
  }, [topicSlug, dataMode, dataVersion]);

  return (
    <div className="space-y-6">
      {/* Header (PDF p.13) */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-content">So sánh thị trường</h1>
          <p className="mt-0.5 text-xs text-content-muted">
            Điều chỉnh cụm từ theo cách người bản địa tìm kiếm tại Hoa Kỳ, Việt Nam và Nhật Bản
          </p>
        </div>

        <select
          aria-label="Kỳ đối chiếu"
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
      </div>

      {/* Shared Topic Selector Card */}
      <div className="rounded-2xl border border-line bg-card p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex-1 min-w-[240px]">
            <label htmlFor="shared-topic-select" className="block text-xs font-semibold text-content">
              Chủ đề chung (Bộ từ khóa bản địa hóa khởi đầu)
            </label>
            <select
              id="shared-topic-select"
              value={topicSlug}
              onChange={(e) => setTopicSlug(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-line bg-elevated px-3 py-2.5 text-xs font-medium text-content focus:border-primary focus:outline-none"
            >
              {presets.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.name} — ({p.queries.US} / {p.queries.VN} / {p.queries.JP})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => fetchComparison(topicSlug, customQueries)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Đối chiếu lại cụm từ
          </button>
        </div>
      </div>

      {/* 3-Country Columns (PDF p.13: Hoa Kỳ · Việt Nam · Nhật Bản) */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {columns.map((col) => {
          const code = col.market_code as MarketCode;
          const accent = COLUMN_ACCENT[code] || '#8B7CFF';
          return (
            <section
              key={code}
              className="flex flex-col justify-between rounded-2xl border border-line bg-card p-5"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-primary/15 px-2 py-0.5 text-xs font-bold text-primary">
                      {code}
                    </span>
                    <h2 className="text-base font-bold text-content">{col.market_name}</h2>
                  </div>
                  <span className="text-[11px] uppercase text-content-muted">
                    Ngôn ngữ: {col.language}
                  </span>
                </div>

                {/* Editable native phrase input */}
                <div>
                  <label className="sr-only" htmlFor={`query-${code}`}>
                    Cụm từ tìm kiếm tại {col.market_name}
                  </label>
                  <input
                    id={`query-${code}`}
                    type="text"
                    value={customQueries[code] ?? col.query}
                    onChange={(e) =>
                      setCustomQueries((prev) => ({ ...prev, [code]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') fetchComparison(topicSlug, customQueries);
                    }}
                    className="w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs font-semibold text-content focus:border-primary focus:outline-none"
                  />
                </div>

                {/* Sparkline panel */}
                <div className="flex h-24 items-center justify-center rounded-xl border border-line/60 bg-elevated/50 px-3">
                  {col.sparkline && col.sparkline.length > 1 ? (
                    <Sparkline points={col.sparkline} color={accent} width={220} height={62} />
                  ) : (
                    <span className="text-xs text-content-muted">
                      Chưa có chuỗi thời gian cho cụm từ này
                    </span>
                  )}
                </div>

                {/* Metrics */}
                <div className="space-y-2.5 border-t border-line pt-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-content-muted">Tăng trưởng</span>
                    <GrowthBadge
                      isBreakout={col.is_breakout}
                      growthPercent={col.growth_percent}
                      rawLabel={col.raw_growth_label}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-content-muted">Mức Top</span>
                    <span className="font-bold text-content">
                      {col.top_index !== null ? col.top_index : '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-content-muted">Điểm xu hướng</span>
                    <span className="font-bold text-primary">
                      {col.trend_score !== null ? col.trend_score.toFixed(1) : '—'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setMarket(code);
                    if (col.keyword_id) {
                      navigate(`/keywords/${col.keyword_id}`);
                    } else {
                      navigate(`/keywords?q=${encodeURIComponent(customQueries[code] || col.query)}`);
                    }
                  }}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-line bg-elevated py-2 text-xs font-semibold text-content hover:border-primary/40"
                >
                  Mở chủ đề <ArrowRight className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMarket(code);
                    navigate(`/videos?q=${encodeURIComponent(customQueries[code] || col.query)}`);
                  }}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-primary/15 py-2 text-xs font-semibold text-primary hover:bg-primary hover:text-white transition-colors"
                >
                  <PlaySquare className="h-3.5 w-3.5" /> Tìm video tại {col.market_name}
                </button>

                <a
                  href={col.google_trends_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-full items-center justify-center gap-1 pt-1 text-[11px] font-medium text-content-muted hover:text-primary"
                >
                  Tra Google Trends <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </section>
          );
        })}
      </div>

      {/* Statistical Comparison Disclaimer (PLAN.md §8.3 & PDF p.13) */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-line bg-card p-4 text-xs text-content-muted">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p>{disclaimer}</p>
      </div>
    </div>
  );
};
