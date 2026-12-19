from __future__ import annotations

from datetime import date, timedelta

import pytest

from backend.analysis.advanced_metrics_gate import (
    AdvancedAnalyticsDisabled,
    ensure_advanced_allowed,
    leadership_score,
    outlier_ratio,
    views_per_hour,
)
from backend.analysis.feasibility import compute_feasibility, quadrant_for
from backend.analysis.trend_score import combine, growth_component, percentile_ranks, series_components


def test_plan_worked_example_85_75() -> None:
    res = combine(95, 80, 76, 90)
    assert res.score == 85.75
    assert res.rating_label == "Ưu tiên cao"


def test_missing_component_gives_no_total() -> None:
    res = combine(90, None, 70, None)
    assert res.score is None
    assert res.missing == ["I", "M"]
    assert res.as_dict()["partial_data"] is True


def test_breakout_ranked_in_highest_group() -> None:
    ranks = growth_component({"a": (None, True), "b": (None, True), "c": (1250, False), "d": (100, False)})
    assert ranks["a"] == ranks["b"] > ranks["c"] > ranks["d"]
    assert ranks["d"] == 0.0


def test_percentile_ties_are_averaged() -> None:
    assert percentile_ranks({"x": 1, "y": 1, "z": 2}) == {"x": 25.0, "y": 25.0, "z": 100.0}


def test_series_components_durability_and_momentum() -> None:
    start = date(2026, 10, 1)
    rising = [(start + timedelta(days=d), 20 + d * 0.8) for d in range(80)]
    flat = [(start + timedelta(days=d), 50.0) for d in range(80)]
    comps = series_components({"rising": rising, "flat": flat}, today=start + timedelta(days=79))
    assert comps["rising"]["M"] == 100.0
    assert comps["flat"]["M"] == 0.0
    assert comps["flat"]["P"] == 100.0
    assert comps["rising"]["I"] is not None and comps["rising"]["I"] > comps["flat"]["I"]


def test_feasibility_conversion_and_quadrants() -> None:
    assert compute_feasibility({k: 5 for k in ["cost", "skill", "differentiation", "volume_30", "production_time", "rights_control"]}) == 100.0
    assert compute_feasibility({}) is None
    assert quadrant_for(80, 80)["label"] == "Ưu tiên thử nghiệm"
    assert quadrant_for(80, 30)["code"] == "need_resources"
    assert quadrant_for(20, 70)["code"] == "can_do_watch"
    assert quadrant_for(20, 20)["code"] == "low"


def test_t15_advanced_metrics_blocked_without_approval() -> None:
    with pytest.raises(AdvancedAnalyticsDisabled):
        ensure_advanced_allowed(False)
    ensure_advanced_allowed(True)


def test_advanced_formulas_from_plan() -> None:
    assert views_per_hour(180_000, 100_000, 4) == 20_000
    refs = [20_000, 25_000, 18_000, 30_000, 22_000] * 2
    assert outlier_ratio(220_000, refs) == 10.0
    assert outlier_ratio(220_000, refs[:5]) is None  # fewer than 10 references
    assert leadership_score(100, 100, 100, 100, 100) == 100.0
