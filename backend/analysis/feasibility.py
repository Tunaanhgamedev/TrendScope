"""Niche feasibility self-assessment (PLAN.md §7.4) and the attraction × feasibility matrix."""

from __future__ import annotations

FEASIBILITY_CRITERIA: list[dict[str, object]] = [
    {"key": "cost", "label": "Chi phí sản xuất phù hợp", "weight": 0.20},
    {"key": "skill", "label": "Kỹ năng hiện có", "weight": 0.20},
    {"key": "differentiation", "label": "Khả năng tạo nội dung khác biệt", "weight": 0.20},
    {"key": "volume_30", "label": "Khả năng làm ít nhất 30 video", "weight": 0.20},
    {"key": "production_time", "label": "Thời gian sản xuất", "weight": 0.10},
    {"key": "rights_control", "label": "Khả năng chủ động về bản quyền, tài nguyên", "weight": 0.10},
]
WEIGHT_BY_KEY = {str(c["key"]): float(c["weight"]) for c in FEASIBILITY_CRITERIA}  # type: ignore[arg-type]


def clamp_score(value: object) -> int:
    try:
        num = int(round(float(value)))  # type: ignore[arg-type]
    except (TypeError, ValueError):
        return 1
    return max(1, min(5, num))


def compute_feasibility(scores: dict[str, object]) -> float | None:
    """Weighted 1–5 self-scores converted to 0–100 (5/5 everywhere = 100, 1/5 = 20).

    Returns None when no criterion has been scored yet.
    """
    if not scores or not any(k in WEIGHT_BY_KEY for k in scores):
        return None
    weighted = 0.0
    for key, weight in WEIGHT_BY_KEY.items():
        weighted += weight * clamp_score(scores.get(key, 1))
    return round(weighted / 5 * 100, 2)


def quadrant_for(attraction: float | None, feasibility: float | None) -> dict[str, str]:
    if attraction is None or feasibility is None:
        return {"code": "unknown", "label": "Chưa đủ dữ liệu", "hint": "Cần điểm sức hút và tự đánh giá"}
    if attraction >= 50 and feasibility >= 50:
        return {"code": "test_first", "label": "Ưu tiên thử nghiệm", "hint": "Nhu cầu tốt, dễ triển khai"}
    if attraction < 50 and feasibility >= 50:
        return {"code": "can_do_watch", "label": "Có thể làm", "hint": "Theo dõi thêm nhu cầu"}
    if attraction >= 50 and feasibility < 50:
        return {"code": "need_resources", "label": "Nghiên cứu thêm nguồn lực", "hint": "Nhu cầu cao, khó sản xuất"}
    return {"code": "low", "label": "Ưu tiên thấp", "hint": "Chỉ làm khi có lợi thế riêng"}
