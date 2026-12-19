"""Optional local Ollama connector (PDF p.22 — port 11434, user notes only)."""

from __future__ import annotations

import json
import re
from typing import Any

import httpx


def suggest_ideas_with_ollama(
    user_notes: str,
    model_name: str = "qwen2.5:7b",
    base_url: str = "http://127.0.0.1:11434",
    count: int = 5,
    transport: httpx.BaseTransport | None = None,
) -> dict[str, Any]:
    cleaned_notes = user_notes.strip()
    if not cleaned_notes:
        raise ValueError("Hãy nhập ý tưởng hoặc ghi chú quan sát của bạn trước khi gọi Ollama.")
    count = max(1, min(count, 10))
    prompt = (
        f"Bạn là biên tập viên nội dung YouTube. Dựa CHỈ trên ghi chú người dùng cung cấp dưới đây, "
        f"hãy đề xuất {count} ý tưởng video thử nghiệm bằng tiếng Việt (không bịa số liệu thị trường hay lượt tìm kiếm). "
        f"Trả về JSON array gồm các object có trường 'title', 'hook_angle', 'outline'.\n\n"
        f"Ghi chú người dùng:\n{cleaned_notes}"
    )
    try:
        with httpx.Client(base_url=base_url.rstrip("/"), timeout=25.0, transport=transport) as client:
            resp = client.post(
                "/api/generate",
                json={"model": model_name.strip() or "qwen2.5:7b", "prompt": prompt, "stream": False},
            )
    except httpx.HTTPError as exc:
        return {
            "status": "unavailable",
            "model": model_name,
            "message": (
                "Không kết nối được Ollama cục bộ tại cổng 11434. Hãy khởi chạy Ollama trên máy "
                "và kiểm tra tên mô hình bằng `ollama list` (luồng nghiên cứu cơ bản vẫn hoạt động bình thường)."
            ),
            "error": str(exc),
            "suggestions": [],
        }

    if resp.status_code >= 400:
        return {
            "status": "error",
            "model": model_name,
            "message": f"Ollama trả về mã lỗi HTTP {resp.status_code}. Kiểm tra xem mô hình '{model_name}' đã được tải chưa.",
            "suggestions": [],
        }

    raw_text = str(resp.json().get("response", "")).strip()
    suggestions: list[dict[str, str]] = []
    match = re.search(r"\[.*\]", raw_text, flags=re.DOTALL)
    if match:
        try:
            parsed = json.loads(match.group(0))
            if isinstance(parsed, list):
                for item in parsed[:count]:
                    if isinstance(item, dict) and item.get("title"):
                        suggestions.append(
                            {
                                "title": str(item.get("title", "")).strip(),
                                "hook_angle": str(item.get("hook_angle", "")).strip(),
                                "outline": str(item.get("outline", "")).strip(),
                            }
                        )
        except json.JSONDecodeError:
            pass

    if not suggestions and raw_text:
        for line in [ln.strip("-•* \t") for ln in raw_text.splitlines() if ln.strip()]:
            if len(line) > 8:
                suggestions.append({"title": line[:200], "hook_angle": "Từ gợi ý Ollama", "outline": ""})
            if len(suggestions) >= count:
                break

    return {
        "status": "ok",
        "model": model_name,
        "message": f"Đã nhận {len(suggestions)} gợi ý từ mô hình cục bộ {model_name}. Hãy duyệt lại trước khi lưu.",
        "suggestions": suggestions,
    }
