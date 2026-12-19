"""Thin client for the official YouTube Data API v3 (read-only, API-key auth)."""

from __future__ import annotations

from typing import Any

import httpx

BASE_URL = "https://www.googleapis.com/youtube/v3"
MAX_IDS_PER_CALL = 50


class YouTubeApiError(RuntimeError):
    def __init__(self, message: str, reason: str = "api_error", status_code: int | None = None) -> None:
        super().__init__(message)
        self.reason = reason
        self.status_code = status_code


class YouTubeConnector:
    def __init__(
        self,
        api_key: str,
        transport: httpx.BaseTransport | None = None,
        timeout: float = 15.0,
    ) -> None:
        if not api_key:
            raise YouTubeApiError("Chưa cấu hình YouTube Data API key.", "missing_key")
        self.api_key = api_key
        self.client = httpx.Client(base_url=BASE_URL, timeout=timeout, transport=transport)

    def close(self) -> None:
        self.client.close()

    # ------------------------------------------------------------------ core
    def _get(self, path: str, params: dict[str, Any]) -> dict[str, Any]:
        clean = {k: v for k, v in params.items() if v not in (None, "", "any")}
        clean["key"] = self.api_key
        try:
            resp = self.client.get(path, params=clean)
        except httpx.HTTPError as exc:
            raise YouTubeApiError(
                "Không kết nối được YouTube Data API (kiểm tra Internet).", "network_error"
            ) from exc
        if resp.status_code >= 400:
            reason = "api_error"
            message = f"YouTube Data API trả lỗi HTTP {resp.status_code}."
            try:
                err = resp.json().get("error", {})
                message = err.get("message", message)
                errors = err.get("errors") or [{}]
                reason = errors[0].get("reason", reason)
            except ValueError:
                pass
            raise YouTubeApiError(message, reason, resp.status_code)
        return resp.json()

    # ------------------------------------------------------------- endpoints
    def search_videos(
        self,
        query: str,
        region_code: str,
        relevance_language: str,
        published_after: str | None = None,
        video_duration: str = "any",
        order: str = "viewCount",
        max_results: int = 25,
        page_token: str | None = None,
    ) -> dict[str, Any]:
        return self._get(
            "/search",
            {
                "part": "snippet",
                "type": "video",
                "q": query,
                "regionCode": region_code,
                "relevanceLanguage": relevance_language,
                "publishedAfter": published_after,
                "videoDuration": video_duration,
                "order": order,
                "maxResults": max(1, min(max_results, 50)),
                "pageToken": page_token,
            },
        )

    def videos(self, ids: list[str]) -> list[dict[str, Any]]:
        items: list[dict[str, Any]] = []
        for chunk in _chunks(ids):
            data = self._get(
                "/videos",
                {"part": "snippet,contentDetails,statistics,status", "id": ",".join(chunk), "maxResults": 50},
            )
            items.extend(data.get("items", []))
        return items

    def channels(self, ids: list[str]) -> list[dict[str, Any]]:
        items: list[dict[str, Any]] = []
        for chunk in _chunks(ids):
            data = self._get(
                "/channels",
                {
                    "part": "snippet,statistics,contentDetails,brandingSettings",
                    "id": ",".join(chunk),
                    "maxResults": 50,
                },
            )
            items.extend(data.get("items", []))
        return items

    def channel_by_handle(self, handle: str) -> dict[str, Any] | None:
        data = self._get(
            "/channels",
            {"part": "snippet,statistics,contentDetails,brandingSettings", "forHandle": handle.lstrip("@")},
        )
        items = data.get("items", [])
        return items[0] if items else None

    def playlist_items(self, playlist_id: str, max_results: int = 50) -> list[dict[str, Any]]:
        data = self._get(
            "/playlistItems",
            {"part": "snippet,contentDetails", "playlistId": playlist_id, "maxResults": max(1, min(max_results, 50))},
        )
        return data.get("items", [])


def _chunks(ids: list[str]) -> list[list[str]]:
    unique = list(dict.fromkeys(i for i in ids if i))
    return [unique[i : i + MAX_IDS_PER_CALL] for i in range(0, len(unique), MAX_IDS_PER_CALL)]
