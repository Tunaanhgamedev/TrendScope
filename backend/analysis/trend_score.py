"""Trend Score (PLAN.md §7.1) — computed only from Google Trends data.

TrendScore = 0.35·G + 0.25·I + 0.25·P + 0.15·M   (each component on a 0–100 scale)

- G: percentile rank of growth inside the same import / market / period.
     Breakout rows are ranked into the highest group (never given a fake %).
- I: mean interest of the most recent 7 days of the shared timeline.
- P: share of the last 8 complete weeks whose mean interest reaches at least
     half of the 7-day mean (durability).
- M: percentile rank of the change between the last 3 complete days and the
     3 days before, among keywords of the same timeline export.

When any component is missing, no total is produced: the caller shows an
"insufficient data" state together with the components that do exist.
"""

from __future__ import annotations

import math
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import date, timedelta
from statistics import mean
from typing import Hashable

WEIGHTS = {"G": 0.35, "I": 0.25, "P": 0.25, "M": 0.15}
MIN_WEEKS_FOR_DURABILITY = 4

RATING_BANDS: list[tuple[float, str, str, str]] = [
    (85, "high_priority", "Ưu tiên cao", "Nghiên cứu ngay"),
    (70, "potential", "Tiềm năng", "Kiểm tra video và đối thủ"),
    (50, "watch", "Theo dõi", "Chờ thêm dữ liệu"),
    (30, "low_priority", "Ưu tiên thấp", "Xem xét khi có lợi thế riêng"),
    (0, "weak", "Yếu trong tập đã khảo sát", "Tạm bỏ qua"),
]


@dataclass
class TrendScoreResult:
    G: float | None = None
    I: float | None = None
    P: float | None = None
    M: float | None = None
    score: float | None = None
    rating_code: str = "insufficient_data"
    rating_label: str = "Chưa đủ dữ liệu"
    rating_action: str = "Nhập thêm CSV chuỗi thời gian hoặc truy vấn tăng trưởng"
    missing: list[str] = field(default_factory=list)

    def as_dict(self) -> dict[str, object]:
        return {
            "components": {"G": self.G, "I": self.I, "P": self.P, "M": self.M},
            "score": self.score,
            "rating_code": self.rating_code,
            "rating_label": self.rating_label,
            "rating_action": self.rating_action,
            "missing_components": self.missing,
            "partial_data": self.score is None,
        }


def percentile_ranks(values: dict[Hashable, float]) -> dict[Hashable, float]:
    """Average-tie percentile rank on a 0–100 scale (lowest → 0, highest → 100)."""
    if not values:
        return {}
    if len(values) == 1:
        key, val = next(iter(values.items()))
        return {key: 100.0 if val > 0 else (0.0 if val < 0 else 50.0)}
    ordered = sorted(values.items(), key=lambda kv: kv[1])
    n = len(ordered)
    ranks: dict[Hashable, float] = {}
    i = 0
    while i < n:
        j = i
        while j + 1 < n and ordered[j + 1][1] == ordered[i][1]:
            j += 1
        avg_pos = (i + j) / 2
        pct = avg_pos / (n - 1) * 100
        for k in range(i, j + 1):
            ranks[ordered[k][0]] = round(pct, 2)
        i = j + 1
    return ranks


def growth_component(rows: dict[Hashable, tuple[float | None, bool]]) -> dict[Hashable, float]:
    """rows: key -> (growth_percent, is_breakout) for one rising-query import.

    Per PDF §06 (p.25) & PLAN.md §7.1: Breakout rows receive 100 points;
    remaining rows are percentile-ranked with averaged ties.
    """
    non_breakout: dict[Hashable, float] = {}
    result: dict[Hashable, float] = {}
    for key, (growth, breakout) in rows.items():
        if breakout:
            result[key] = 100.0
        elif growth is not None:
            non_breakout[key] = growth
    if non_breakout:
        has_breakout = bool(result)
        if has_breakout and len(non_breakout) == 1:
            only_key = next(iter(non_breakout))
            result[only_key] = 50.0
        elif has_breakout:
            # Scale non-breakout ranks to [0, 95] so Breakout (100) stays strictly on top
            raw_ranks = percentile_ranks(non_breakout)
            for k, r in raw_ranks.items():
                result[k] = round(r * 0.95, 2)
        else:
            result.update(percentile_ranks(non_breakout))
    return result


def _seven_day_mean(points: list[tuple[date, float]]) -> float | None:
    if not points:
        return None
    last = points[-1][0]
    window = [v for d, v in points if d > last - timedelta(days=7)]
    return mean(window) if window else None


def durability_component(points: list[tuple[date, float]], seven_day_mean: float | None) -> float | None:
    if seven_day_mean is None or not points:
        return None
    by_week: dict[tuple[int, int], list[tuple[date, float]]] = defaultdict(list)
    for d, v in points:
        iso = d.isocalendar()
        by_week[(iso[0], iso[1])].append((d, v))
    weeks = sorted(by_week)
    last_week = (points[-1][0].isocalendar()[0], points[-1][0].isocalendar()[1])
    last_week_days = {d for d, _ in by_week[last_week]}
    is_daily_tail = len(points) >= 2 and (points[-1][0] - points[-2][0]).days == 1
    if is_daily_tail and len(last_week_days) < 7:
        weeks = [w for w in weeks if w != last_week]
    complete = weeks[-8:]
    if len(complete) < MIN_WEEKS_FOR_DURABILITY:
        return None
    threshold = seven_day_mean / 2
    hits = sum(1 for w in complete if mean(v for _, v in by_week[w]) >= threshold)
    return round(hits / len(complete) * 100, 2)


def momentum_change(points: list[tuple[date, float]], today: date | None = None) -> float | None:
    """Raw change between the last 3 complete days and the 3 days before."""
    daily = list(points)
    if today is not None and daily and daily[-1][0] >= today:
        daily = daily[:-1]  # today's point is still incomplete
    if len(daily) < 6:
        return None
    tail = daily[-6:]
    for (d1, _), (d2, _) in zip(tail, tail[1:]):
        if (d2 - d1).days != 1:
            return None
    previous = mean(v for _, v in tail[:3])
    recent = mean(v for _, v in tail[3:])
    if previous == 0:
        return recent * 100 if recent else 0.0
    return (recent - previous) / previous * 100


def series_components(
    series: dict[Hashable, list[tuple[date, float]]],
    today: date | None = None,
) -> dict[Hashable, dict[str, float | None]]:
    """Compute I, P, M for every keyword of ONE timeline export."""
    result: dict[Hashable, dict[str, float | None]] = {}
    raw_momentum: dict[Hashable, float] = {}
    for key, pts in series.items():
        pts_sorted = sorted(pts)
        seven = _seven_day_mean(pts_sorted)
        result[key] = {
            "I": round(min(seven, 100.0), 2) if seven is not None else None,
            "P": durability_component(pts_sorted, seven),
            "M": None,
        }
        change = momentum_change(pts_sorted, today)
        if change is not None:
            raw_momentum[key] = change
    for key, rank in percentile_ranks(raw_momentum).items():
        result[key]["M"] = rank
    return result


def rating_for(score: float) -> tuple[str, str, str]:
    for threshold, code, label, action in RATING_BANDS:
        if score >= threshold:
            return code, label, action
    return RATING_BANDS[-1][1:]


def combine(G: float | None, I: float | None, P: float | None, M: float | None) -> TrendScoreResult:
    res = TrendScoreResult(G=G, I=I, P=P, M=M)
    comps = {"G": G, "I": I, "P": P, "M": M}
    res.missing = [k for k, v in comps.items() if v is None]
    if res.missing:
        return res
    total = sum(WEIGHTS[k] * float(v) for k, v in comps.items())  # type: ignore[arg-type]
    res.score = round(total, 2)
    res.rating_code, res.rating_label, res.rating_action = rating_for(res.score)
    return res
