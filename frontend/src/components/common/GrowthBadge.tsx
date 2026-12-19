import React from 'react';
import { Flame, TrendingDown, TrendingUp } from 'lucide-react';

interface GrowthBadgeProps {
  isBreakout?: boolean;
  growthPercent?: number | null;
  rawLabel?: string | null;
}

export const GrowthBadge: React.FC<GrowthBadgeProps> = ({
  isBreakout,
  growthPercent,
  rawLabel,
}) => {
  if (isBreakout) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-warning border border-amber-500/30">
        <Flame className="h-3.5 w-3.5 shrink-0" />
        Đột phá
      </span>
    );
  }

  if (growthPercent === null || growthPercent === undefined) {
    if (rawLabel) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-elevated px-2.5 py-0.5 text-xs font-medium text-content-muted">
          {rawLabel}
        </span>
      );
    }
    return <span className="text-xs text-content-muted">—</span>;
  }

  if (growthPercent < 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-xs font-semibold text-negative">
        <TrendingDown className="h-3.5 w-3.5 shrink-0" />
        {growthPercent.toLocaleString('vi-VN')}%
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-positive">
      <TrendingUp className="h-3.5 w-3.5 shrink-0" />
      +{growthPercent.toLocaleString('vi-VN')}%
    </span>
  );
};
