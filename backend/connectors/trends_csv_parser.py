"""Parser for raw Google Trends CSV exports (EN / VI / JA interfaces).

Supported export types:
- ``multiTimeline``  : interest over time (Day / Week / Month / hourly)
- ``relatedQueries`` : TOP + RISING query sections (Breakout preserved)
- ``relatedTopics``  : TOP + RISING topic sections
- ``geoMap``         : interest by region
- ``custom_table``   : simple "keyword,value[,growth]" table typed by the user
"""

from __future__ import annotations

import csv
import hashlib
import io
import re
from dataclasses import dataclass, field
from datetime import date, datetime

TOP_MARKERS = {"top", "hàng đầu", "phổ biến nhất", "上位", "トップ"}
RISING_MARKERS = {"rising", "gia tăng", "đang tăng", "tăng nhanh", "急上昇", "上昇"}
BREAKOUT_TOKENS = {"breakout", "đột phá", "tăng đột biến", "急上昇"}

TIME_HEADERS = {
    "day", "week", "month", "time", "date",
    "ngày", "tuần", "tháng", "thời gian",
    "日", "週", "月", "日付", "時間", "期間",
}
GEO_HEADERS = {
    "region", "country", "city", "metro", "subregion", "dma",
    "khu vực", "quốc gia", "thành phố", "tỉnh/thành phố", "vùng", "tiểu vùng",
    "地域", "国", "都道府県", "市区町村", "大都市圏",
}
MARKET_HINTS = {
    "united states": "US", "hoa kỳ": "US", "mỹ": "US", "アメリカ合衆国": "US", "米国": "US",
    "vietnam": "VN", "viet nam": "VN", "việt nam": "VN", "ベトナム": "VN",
    "japan": "JP", "nhật bản": "JP", "日本": "JP",
}
MARKET_LANG = {"VN": "vi", "US": "en", "JP": "ja"}

_JA_RE = re.compile(r"[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uff66-\uff9f]")
_VI_RE = re.compile(
    r"[ăâđêôơưàáạảãầấậẩẫằắặẳẵèéẹẻẽềếệểễìíịỉĩòóọỏõồốộổỗờớợởỡùúụủũừứựửữỳýỵỷỹ]",
    re.IGNORECASE,
)
_COLUMN_RE = re.compile(r"^(?P<kw>.*?):\s*\((?P<geo>.*)\)\s*$")
_DATE_FORMATS = ("%Y-%m-%d", "%Y-%m-%dT%H", "%Y-%m", "%Y/%m/%d", "%Y/%m", "%d/%m/%Y")

VALID_CSV_TYPES = {"multiTimeline", "relatedQueries", "relatedTopics", "geoMap", "custom_table"}


class TrendsCsvError(ValueError):
    """Raised when a file cannot be interpreted as a Google Trends export."""


@dataclass
class TrendRecord:
    keyword: str
    record_type: str  # top | rising | timeseries | geo | custom
    interest_index: float | None = None
    growth_percent: float | None = None
    is_breakout: bool = False
    raw_growth_label: str | None = None
    point_date: str | None = None
    region_name: str | None = None


@dataclass
class ParsedTrendsFile:
    csv_type: str
    encoding: str
    file_hash_sha256: str
    category: str = "All categories"
    detected_market: str | None = None
    timeframe: str | None = None
    period_start: str | None = None
    period_end: str | None = None
    records: list[TrendRecord] = field(default_factory=list)

    @property
    def keywords(self) -> list[str]:
        seen: dict[str, None] = {}
        for rec in self.records:
            seen.setdefault(rec.keyword, None)
        return list(seen)


# --------------------------------------------------------------------------- helpers


def sha256_bytes(content: bytes) -> str:
    return hashlib.sha256(content).hexdigest()


def decode_csv_bytes(content: bytes) -> tuple[str, str]:
    if content.startswith((b"\xff\xfe", b"\xfe\xff")):
        return content.decode("utf-16"), "utf-16"
    for enc in ("utf-8-sig", "utf-16"):
        try:
            text = content.decode(enc)
        except UnicodeDecodeError:
            continue
        if enc == "utf-16" and "\x00" in text:
            continue
        return text, enc
    return content.decode("cp1252", errors="replace"), "cp1252"


def detect_language(text: str, default: str = "en") -> str:
    if _JA_RE.search(text):
        return "ja"
    if _VI_RE.search(text):
        return "vi"
    return default


def parse_index_cell(raw: str) -> float | None:
    """Interest index 0–100. ``<1`` keeps a low (non-zero) signal of 0.5."""
    value = raw.strip()
    if not value:
        return None
    if value.startswith("<"):
        return 0.5
    digits = re.sub(r"[^\d.]", "", value.replace(",", "."))
    if not digits:
        return None
    try:
        return float(digits)
    except ValueError:
        return None


def parse_growth_cell(raw: str) -> tuple[float | None, bool, str]:
    """Return (growth_percent, is_breakout, raw_label).

    Breakout labels never receive a fabricated percentage (test case T04).
    Growth percentages in Trends exports are integers, so both ``,`` (EN) and
    ``.`` (VI) are treated as thousands separators: ``+1,250%`` == ``+1.250%``.
    """
    label = raw.strip()
    if label.lower() in BREAKOUT_TOKENS:
        return None, True, label
    negative = label.startswith("-")
    digits = re.sub(r"\D", "", label)
    if not digits:
        return None, False, label
    value = float(digits)
    return (-value if negative else value), False, label


def parse_date_cell(raw: str) -> date | None:
    value = raw.strip()
    for fmt in _DATE_FORMATS:
        try:
            return datetime.strptime(value, fmt).date()
        except ValueError:
            continue
    return None


def split_column_header(header: str) -> tuple[str, str | None]:
    match = _COLUMN_RE.match(header.strip())
    if match:
        return match.group("kw").strip(), match.group("geo").strip()
    return header.strip(), None


def market_from_geo_hint(hint: str | None) -> str | None:
    if not hint:
        return None
    low = hint.strip().lower()
    for key, code in MARKET_HINTS.items():
        if key in low:
            return code
    return None


def timeframe_from_span(start: date, end: date) -> str:
    days = (end - start).days
    if days <= 1:
        return "24h"
    if days <= 8:
        return "7d"
    if days <= 31:
        return "30d"
    if days <= 95:
        return "90d"
    if days <= 370:
        return "12m"
    return "5y"


def _is_marker(cell: str, markers: set[str]) -> bool:
    return cell.strip().lower() in markers


# --------------------------------------------------------------------------- parsers


def _parse_related(rows: list[list[str]], csv_type: str) -> list[TrendRecord]:
    records: list[TrendRecord] = []
    section: str | None = None
    for row in rows:
        cells = [c.strip() for c in row]
        if not any(cells):
            continue
        non_empty = [c for c in cells if c]
        if len(non_empty) == 1:
            cell = non_empty[0]
            if _is_marker(cell, TOP_MARKERS):
                section = "top"
            elif _is_marker(cell, RISING_MARKERS):
                section = "rising"
            continue
        if section is None or len(cells) < 2:
            continue
        name = cells[0]
        value = ",".join(cells[1:]).strip().strip(",")
        if not name:
            continue
        if section == "top":
            records.append(
                TrendRecord(keyword=name, record_type="top", interest_index=parse_index_cell(value))
            )
        else:
            growth, breakout, label = parse_growth_cell(value)
            records.append(
                TrendRecord(
                    keyword=name,
                    record_type="rising",
                    growth_percent=growth,
                    is_breakout=breakout,
                    raw_growth_label=label,
                )
            )
    if not records:
        raise TrendsCsvError(f"Không tìm thấy dòng dữ liệu TOP/RISING hợp lệ trong file {csv_type}.")
    return records


def _parse_timeline(header: list[str], rows: list[list[str]]) -> tuple[list[TrendRecord], str | None, list[date]]:
    columns = [split_column_header(h) for h in header[1:]]
    market = next((market_from_geo_hint(geo) for _, geo in columns if market_from_geo_hint(geo)), None)
    records: list[TrendRecord] = []
    dates: list[date] = []
    for row in rows:
        if not row or not row[0].strip():
            continue
        point = parse_date_cell(row[0])
        if point is None:
            continue
        dates.append(point)
        for idx, (keyword, _geo) in enumerate(columns, start=1):
            if idx >= len(row) or not keyword:
                continue
            value = parse_index_cell(row[idx])
            if value is None:
                continue
            records.append(
                TrendRecord(
                    keyword=keyword,
                    record_type="timeseries",
                    interest_index=value,
                    point_date=point.isoformat(),
                )
            )
    if not records:
        raise TrendsCsvError("File chuỗi thời gian không có điểm dữ liệu hợp lệ.")
    return records, market, dates


def _parse_geo(header: list[str], rows: list[list[str]]) -> tuple[list[TrendRecord], str | None]:
    columns = [split_column_header(h) for h in header[1:]]
    records: list[TrendRecord] = []
    for row in rows:
        if len(row) < 2 or not row[0].strip():
            continue
        for idx, (keyword, _geo) in enumerate(columns, start=1):
            if idx >= len(row):
                continue
            value = parse_index_cell(row[idx])
            records.append(
                TrendRecord(
                    keyword=keyword,
                    record_type="geo",
                    interest_index=value,
                    region_name=row[0].strip(),
                )
            )
    if not records:
        raise TrendsCsvError("File phân bố theo khu vực không có dữ liệu hợp lệ.")
    return records, None


def _parse_custom(header: list[str], rows: list[list[str]]) -> list[TrendRecord]:
    records: list[TrendRecord] = []
    body = rows
    # Header row optional: if second cell of header is numeric/growth-like, treat it as data.
    if parse_index_cell(header[1]) is not None or header[1].strip().lower() in BREAKOUT_TOKENS:
        body = [header, *rows]
    for row in body:
        if len(row) < 2 or not row[0].strip():
            continue
        keyword = row[0].strip()
        second = row[1].strip()
        growth_cell = row[2].strip() if len(row) > 2 else ""
        if second.startswith(("+", "-")) or second.lower() in BREAKOUT_TOKENS or second.endswith("%"):
            growth, breakout, label = parse_growth_cell(second)
            records.append(
                TrendRecord(keyword, "rising", None, growth, breakout, label)
            )
            continue
        rec = TrendRecord(keyword, "custom", parse_index_cell(second))
        if growth_cell:
            rec.growth_percent, rec.is_breakout, rec.raw_growth_label = parse_growth_cell(growth_cell)
        records.append(rec)
    if not records:
        raise TrendsCsvError("Bảng từ khóa tùy chỉnh không có dòng hợp lệ.")
    return records


def detect_csv_type(filename: str, rows: list[list[str]]) -> str:
    lower_name = filename.lower()
    has_sections = any(
        len([c for c in row if c.strip()]) == 1
        and (_is_marker(next(c for c in row if c.strip()), TOP_MARKERS)
             or _is_marker(next(c for c in row if c.strip()), RISING_MARKERS))
        for row in rows
        if any(c.strip() for c in row)
    )
    if has_sections:
        if "topic" in lower_name or "entities" in lower_name or "chủ đề" in lower_name:
            return "relatedTopics"
        return "relatedQueries"
    header = next((r for r in rows if len([c for c in r if c.strip()]) >= 2), None)
    if header is None:
        raise TrendsCsvError("Không nhận diện được cấu trúc file CSV Google Trends.")
    first = header[0].strip().lower()
    if first in TIME_HEADERS or "multitimeline" in lower_name:
        return "multiTimeline"
    if first in GEO_HEADERS or "geomap" in lower_name:
        return "geoMap"
    data_rows = rows[rows.index(header) + 1 :]
    first_data = next((r for r in data_rows if r and r[0].strip()), None)
    if first_data and parse_date_cell(first_data[0]):
        return "multiTimeline"
    return "custom_table"


def parse_trends_csv(
    content: bytes,
    filename: str = "upload.csv",
    csv_type_override: str | None = None,
) -> ParsedTrendsFile:
    if not content.strip():
        raise TrendsCsvError("File rỗng.")
    text, encoding = decode_csv_bytes(content)
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    rows = list(csv.reader(io.StringIO(text)))

    category = "All categories"
    body_start = 0
    for idx, row in enumerate(rows):
        cells = [c for c in row if c.strip()]
        if not cells:
            continue
        if len(cells) == 1 and ":" in cells[0] and not _is_marker(cells[0], TOP_MARKERS | RISING_MARKERS):
            category = cells[0].split(":", 1)[1].strip() or category
            body_start = idx + 1
        break
    body = rows[body_start:]

    csv_type = csv_type_override if csv_type_override in VALID_CSV_TYPES else detect_csv_type(filename, body)
    parsed = ParsedTrendsFile(
        csv_type=csv_type,
        encoding=encoding,
        file_hash_sha256=sha256_bytes(content),
        category=category,
    )

    if csv_type in {"relatedQueries", "relatedTopics"}:
        parsed.records = _parse_related(body, csv_type)
        return parsed

    non_empty = [r for r in body if any(c.strip() for c in r)]
    if not non_empty or len(non_empty[0]) < 2:
        raise TrendsCsvError("Thiếu dòng tiêu đề cột trong file CSV.")
    header, data = non_empty[0], non_empty[1:]

    if csv_type == "multiTimeline":
        records, market, dates = _parse_timeline(header, data)
        parsed.records = records
        parsed.detected_market = market
        if dates:
            start, end = min(dates), max(dates)
            parsed.period_start, parsed.period_end = start.isoformat(), end.isoformat()
            parsed.timeframe = timeframe_from_span(start, end)
    elif csv_type == "geoMap":
        parsed.records, parsed.detected_market = _parse_geo(header, data)
    else:
        parsed.records = _parse_custom(header, data)
    return parsed
