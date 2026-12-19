"""Gate for derived YouTube metrics (PLAN.md §2.3-D, §7.3, test case T15).

YouTube Developer Policies restrict cross-channel aggregation, new derived
metrics and channel ranking under standard API access. These functions exist
so the feature can be switched on once the project is audited/approved, but
every entry point must call :func:`ensure_advanced_allowed` first.
"""

from __future__ import annotations

from statistics import median


class AdvancedAnalyticsDisabled(PermissionError):
    code = "advanced_analytics_disabled"
    message = (
        "Chức năng chỉ số suy diễn (VPH, Outlier, Leadership Score) đang tắt. "
        "Chỉ bật sau khi dự án được YouTube chấp thuận phạm vi phân tích nâng cao. "
        "Trong lúc chờ, hãy kiểm tra Outlier Score trực tiếp trong YouTube Studio → Insights → Research."
    )

    def __init__(self) -> None:
        super().__init__(self.message)


def ensure_advanced_allowed(approved_analytics_mode: bool) -> None:
    if not approved_analytics_mode:
        raise AdvancedAnalyticsDisabled()


def views_per_hour(current_views: int, previous_views: int, hours_between: float) -> float | None:
    if hours_between <= 0:
        return None
    return (current_views - previous_views) / hours_between


def outlier_ratio(video_views: int, reference_views: list[int], min_reference: int = 10) -> float | None:
    """Views ÷ median of up to 20 earlier same-format, same-age videos (needs ≥ 10)."""
    refs = reference_views[:20]
    if len(refs) < min_reference:
        return None
    med = median(refs)
    if med <= 0:
        return None
    return round(video_views / med, 2)


def leadership_score(a: float, b: float, c: float, d: float, e: float) -> float:
    """0.30·A + 0.25·B + 0.20·C + 0.15·D + 0.10·E (all inputs on 0–100)."""
    return round(0.30 * a + 0.25 * b + 0.20 * c + 0.15 * d + 0.10 * e, 2)
