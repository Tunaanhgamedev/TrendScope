import React, { useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { useAppContext } from '../context/AppContext';

export const FeasibilityRadarChart: React.FC<{ scores: Record<string, number> }> = ({ scores }) => {
  const { theme } = useAppContext();
  const isDark = theme === 'dark';

  const option = useMemo(() => {
    const labelColor = isDark ? '#A7B4CA' : '#475569';
    const lineColor = isDark ? '#222D4A' : '#CBD5E1';
    return {
      backgroundColor: 'transparent',
      radar: {
        indicator: [
          { name: 'Chi phí (20%)', max: 5 },
          { name: 'Kỹ năng (20%)', max: 5 },
          { name: 'Khác biệt (20%)', max: 5 },
          { name: '30 tập (20%)', max: 5 },
          { name: 'Thời gian (10%)', max: 5 },
          { name: 'Bản quyền (10%)', max: 5 },
        ],
        axisName: { color: labelColor, fontSize: 11 },
        splitArea: { show: false },
        splitLine: { lineStyle: { color: lineColor } },
        axisLine: { lineStyle: { color: lineColor } },
      },
      series: [
        {
          type: 'radar',
          data: [
            {
              value: [
                scores.cost ?? 3,
                scores.skill ?? 3,
                scores.differentiation ?? 3,
                scores.volume_30 ?? 3,
                scores.production_time ?? 3,
                scores.rights_control ?? 3,
              ],
              name: 'Khả năng sản xuất',
              lineStyle: { color: '#8B7CFF', width: 2.2 },
              itemStyle: { color: '#8B7CFF' },
              areaStyle: { color: 'rgba(139, 124, 255, 0.24)' },
            },
          ],
        },
      ],
    };
  }, [scores, isDark]);

  return <ReactECharts option={option} style={{ height: 260, width: '100%' }} notMerge />;
};

export const FeasibilityScatterChart: React.FC<{
  items: {
    niche_id: number;
    name: string;
    search_attraction: number | null;
    feasibility_total: number | null;
    quadrant: { code: string; label: string };
  }[];
  onSelectNiche?: (id: number) => void;
}> = ({ items, onSelectNiche }) => {
  const { theme } = useAppContext();
  const isDark = theme === 'dark';

  const valid = items.filter(
    (it) => it.search_attraction !== null && it.feasibility_total !== null
  );

  const option = useMemo(() => {
    const gridColor = isDark ? '#222D4A' : '#E2E8F0';
    const labelColor = isDark ? '#94A3B8' : '#475569';
    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        backgroundColor: isDark ? '#131A2E' : '#FFFFFF',
        borderColor: gridColor,
        textStyle: { color: isDark ? '#F1F5F9' : '#0F172A', fontSize: 12 },
        formatter: (params: any) => {
          const d = params.data;
          return `<strong>${d.name}</strong><br/>Sức hút tìm kiếm: ${d.value[0]}<br/>Khả năng sản xuất: ${d.value[1]}/100<br/><em>${d.quadLabel}</em>`;
        },
      },
      grid: { left: 58, right: 28, top: 24, bottom: 42 },
      xAxis: {
        name: 'Sức hút tìm kiếm',
        nameLocation: 'middle',
        nameGap: 26,
        min: 0,
        max: 100,
        splitLine: { lineStyle: { color: gridColor, type: 'dashed' } },
        axisLabel: { color: labelColor, fontSize: 11 },
        nameTextStyle: { color: labelColor, fontSize: 11 },
      },
      yAxis: {
        name: 'Khả năng sản xuất',
        nameLocation: 'middle',
        nameGap: 40,
        min: 0,
        max: 100,
        splitLine: { lineStyle: { color: gridColor, type: 'dashed' } },
        axisLabel: { color: labelColor, fontSize: 11 },
        nameTextStyle: { color: labelColor, fontSize: 11 },
      },
      series: [
        {
          type: 'scatter',
          symbolSize: 15,
          data: valid.map((it) => ({
            nicheId: it.niche_id,
            name: it.name,
            quadLabel: it.quadrant.label,
            value: [it.search_attraction, it.feasibility_total],
            itemStyle: {
              color:
                it.quadrant.code === 'test_first'
                  ? '#34D399'
                  : it.quadrant.code === 'need_resources'
                  ? '#F59E0B'
                  : '#8B7CFF',
            },
          })),
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: '#8B7CFF', type: 'dashed', opacity: 0.5 },
            data: [{ xAxis: 50 }, { yAxis: 50 }],
          },
        },
      ],
    };
  }, [valid, isDark]);

  const onEvents = useMemo(
    () => ({
      click: (params: any) => {
        if (onSelectNiche && params?.data?.nicheId) {
          onSelectNiche(params.data.nicheId);
        }
      },
    }),
    [onSelectNiche]
  );

  if (valid.length === 0) {
    return (
      <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-line bg-elevated/40 p-6 text-center text-xs text-content-muted">
        Chưa có ngách nào đủ cả hai trục (Sức hút tìm kiếm & Điểm tự đánh giá).
      </div>
    );
  }

  return <ReactECharts option={option} onEvents={onEvents} style={{ height: 280, width: '100%' }} notMerge />;
};
