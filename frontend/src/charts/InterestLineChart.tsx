import React, { useMemo, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import { SparkPoint } from '../services/api';
import { useAppContext } from '../context/AppContext';

const SERIES_COLORS = ['#8B7CFF', '#34D399', '#F59E0B', '#60A5FA', '#FB7185'];

export interface ChartSeriesInput {
  name: string;
  points: SparkPoint[];
}

interface InterestLineChartProps {
  series: ChartSeriesInput[];
  height?: number;
  emptyMessage?: string;
}

export const InterestLineChart: React.FC<InterestLineChartProps> = ({
  series,
  height = 265,
  emptyMessage = 'Chưa có dữ liệu chuỗi thời gian (multiTimeline) cho phạm vi đang chọn. Hãy nhấn "Nhập CSV" để thêm tệp Interest over time.',
}) => {
  const { theme } = useAppContext();
  const [hidden, setHidden] = useState<Record<string, boolean>>({});

  const toggleSeries = (name: string) => {
    setHidden((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  const option = useMemo(() => {
    const active = series.filter((s) => !hidden[s.name] && s.points.length > 0);
    const allDates = Array.from(
      new Set(series.flatMap((s) => s.points.map((p) => p.date)))
    ).sort();

    const isDark = theme === 'dark';
    const gridColor = isDark ? '#222D4A' : '#E2E8F0';
    const labelColor = isDark ? '#94A3B8' : '#475569';

    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: isDark ? '#131A2E' : '#FFFFFF',
        borderColor: gridColor,
        textStyle: {
          color: isDark ? '#F1F5F9' : '#0F172A',
          fontSize: 12,
        },
      },
      grid: {
        left: 34,
        right: 16,
        top: 16,
        bottom: 28,
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: allDates.map((d) => d.slice(5).replace('-', '/')),
        axisLine: { lineStyle: { color: gridColor } },
        axisLabel: { color: labelColor, fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: 100,
        interval: 25,
        splitLine: { lineStyle: { color: gridColor, type: 'dashed' } },
        axisLabel: { color: labelColor, fontSize: 11 },
      },
      series: active.map((s) => {
        const origIdx = series.findIndex((item) => item.name === s.name);
        const color = SERIES_COLORS[origIdx % SERIES_COLORS.length];
        const mapByDate = new Map(s.points.map((p) => [p.date, p.value]));
        return {
          name: s.name,
          type: 'line',
          smooth: 0.35,
          showSymbol: false,
          symbolSize: 6,
          lineStyle: { width: 2.4, color },
          itemStyle: { color },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: `${color}33` },
                { offset: 1, color: `${color}03` },
              ],
            },
          },
          data: allDates.map((d) => mapByDate.get(d) ?? null),
        };
      }),
    };
  }, [series, hidden, theme]);

  if (!series || series.length === 0 || series.every((s) => s.points.length === 0)) {
    return (
      <div
        className="flex items-center justify-center rounded-xl border border-dashed border-line bg-elevated/40 px-6 text-center text-xs text-content-muted"
        style={{ height }}
      >
        {emptyMessage}
      </div>
    );
  }

  return (
    <div>
      {/* Interactive Legend Pills (PDF p.8 & p.10: click colored name to hide/show line) */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {series.map((s, idx) => {
          const color = SERIES_COLORS[idx % SERIES_COLORS.length];
          const isOff = Boolean(hidden[s.name]);
          return (
            <button
              key={s.name}
              type="button"
              onClick={() => toggleSeries(s.name)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-opacity ${
                isOff
                  ? 'border-line bg-elevated/40 text-content-muted opacity-50 line-through'
                  : 'border-line bg-elevated text-content hover:border-primary/40'
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: color }}
              />
              {s.name}
            </button>
          );
        })}
      </div>

      <ReactECharts option={option} style={{ height, width: '100%' }} notMerge />
    </div>
  );
};
