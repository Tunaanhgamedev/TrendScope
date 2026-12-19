"""04. Interactive Niche Map (React Flow), Niche Profiles & Feasibility Matrix endpoints."""

from __future__ import annotations

import json
import re
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from backend.analysis.feasibility import (
    FEASIBILITY_CRITERIA,
    clamp_score,
    compute_feasibility,
    quadrant_for,
)
from backend.connectors.trends_csv_parser import MARKET_LANG, detect_language
from backend.database.connection import get_db
from backend.database.models import (
    Keyword,
    Niche,
    NicheEdge,
    NicheKeyword,
    ResearchBoard,
    SavedItem,
    VideoIdea,
)
from backend.database.seed import LEVEL_LABELS, get_or_create_keyword
from backend.services.settings_service import get_setting
from backend.services.trend_analysis_service import keyword_trend_table

router = APIRouter(prefix="/api", tags=["niches"])


def _slugify(text: str) -> str:
    slug = re.sub(r"[^\w\s-]", "", text.lower(), flags=re.UNICODE)
    slug = re.sub(r"[\s_]+", "-", slug).strip("-")
    return slug or "niche"


def _unique_slug(db: Session, base_text: str) -> str:
    base = _slugify(base_text)
    candidate = base
    counter = 2
    while db.scalar(select(Niche).where(Niche.slug == candidate)) is not None:
        candidate = f"{base}-{counter}"
        counter += 1
    return candidate


class CreateNichePayload(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    description: str = ""
    level: int = Field(default=3, ge=1, le=6)
    market_code: str = "US"
    parent_niche_id: int | None = None
    child_name: str = ""
    keywords_csv: str = ""
    source_type: str = "manual"
    position_x: float = 240.0
    position_y: float = 200.0


class UpdateNichePayload(BaseModel):
    name: str | None = None
    description: str | None = None
    level: int | None = None
    position_x: float | None = None
    position_y: float | None = None
    is_collapsed: bool | None = None


class CreateEdgePayload(BaseModel):
    parent_niche_id: int
    child_niche_id: int
    relation_type: str = "hierarchy"


class LinkKeywordPayload(BaseModel):
    keyword_text: str
    market_code: str = "US"
    relevance_note: str = ""


class FeasibilityPayload(BaseModel):
    scores: dict[str, int]
    search_attraction_override: float | None = None
    note: str = ""
    collection_name: str = ""
    research_status: str = "reviewing"


def _serialize_niche(n: Niche, keywords: list[dict[str, Any]] | None = None) -> dict[str, Any]:
    try:
        scores = json.loads(n.feasibility_scores_json or "{}")
    except json.JSONDecodeError:
        scores = {}
    return {
        "id": n.id,
        "name": n.name,
        "slug": n.slug,
        "level": n.level,
        "level_label": n.level_label or LEVEL_LABELS.get(n.level, "Ngách"),
        "description": n.description,
        "market_code": n.market_code,
        "source_type": n.source_type,
        "feasibility_scores": scores,
        "feasibility_total": n.feasibility_total,
        "search_attraction_override": n.search_attraction_override,
        "position_x": n.position_x,
        "position_y": n.position_y,
        "is_collapsed": bool(n.is_collapsed),
        "keywords": keywords or [],
    }


def _build_breadcrumb(niche_id: int, niches_by_id: dict[int, Niche], parent_map: dict[int, int]) -> list[dict[str, Any]]:
    chain: list[dict[str, Any]] = []
    cur: int | None = niche_id
    visited: set[int] = set()
    while cur is not None and cur in niches_by_id and cur not in visited:
        visited.add(cur)
        n = niches_by_id[cur]
        chain.append({"id": n.id, "name": n.name, "slug": n.slug, "level": n.level})
        cur = parent_map.get(cur)
    chain.reverse()
    return chain


@router.get("/niches")
def list_niches(
    market: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    niches = list(db.scalars(select(Niche).order_by(Niche.level.asc(), Niche.id.asc())).all())
    kw_links = db.execute(
        select(NicheKeyword, Keyword).join(Keyword, Keyword.id == NicheKeyword.keyword_id)
    ).all()
    kws_by_niche: dict[int, list[dict[str, Any]]] = {}
    for link, kw in kw_links:
        if market and link.market_code != market.upper():
            continue
        kws_by_niche.setdefault(link.niche_id, []).append(
            {
                "keyword_id": kw.id,
                "keyword": kw.original_text,
                "market_code": link.market_code,
                "localized_query": link.localized_query or kw.original_text,
            }
        )
    domains = [_serialize_niche(n, kws_by_niche.get(n.id, [])) for n in niches if n.level == 1]
    return {
        "domains": domains,
        "items": [_serialize_niche(n, kws_by_niche.get(n.id, [])) for n in niches],
        "criteria": FEASIBILITY_CRITERIA,
    }


@router.get("/niches/tree")
def get_niche_tree(
    market: str = Query(default="US"),
    domain_slug: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Return hierarchical nodes & edges ready for React Flow (@xyflow/react) + outline sidebar."""
    market_code = market.upper()
    niches = list(db.scalars(select(Niche).order_by(Niche.level.asc(), Niche.id.asc())).all())
    edges = list(db.scalars(select(NicheEdge)).all())
    niches_by_id = {n.id: n for n in niches}

    kw_links = db.execute(
        select(NicheKeyword, Keyword).join(Keyword, Keyword.id == NicheKeyword.keyword_id)
    ).all()
    kws_by_niche: dict[int, list[dict[str, Any]]] = {}
    for link, kw in kw_links:
        kws_by_niche.setdefault(link.niche_id, []).append(
            {
                "keyword_id": kw.id,
                "keyword": kw.original_text,
                "market_code": link.market_code,
            }
        )

    # Filter subtree when a specific top-level domain tab is selected (PDF p.11)
    included_ids: set[int] = {n.id for n in niches}
    if domain_slug and domain_slug != "all":
        root = next((n for n in niches if n.slug == domain_slug), None)
        if root:
            included_ids = {root.id}
            children_by_parent: dict[int, list[int]] = {}
            for e in edges:
                children_by_parent.setdefault(e.parent_niche_id, []).append(e.child_niche_id)
            stack = [root.id]
            while stack:
                curr = stack.pop()
                for child_id in children_by_parent.get(curr, []):
                    if child_id not in included_ids:
                        included_ids.add(child_id)
                        stack.append(child_id)

    filtered_niches = [n for n in niches if n.id in included_ids]
    filtered_edges = [
        e for e in edges if e.parent_niche_id in included_ids and e.child_niche_id in included_ids
    ]

    domains = [
        {"id": n.id, "name": n.name, "slug": n.slug}
        for n in niches
        if n.level == 1
    ]

    return {
        "market_code": market_code,
        "domains": domains,
        "nodes": [
            _serialize_niche(niches_by_id[n.id], kws_by_niche.get(n.id, []))
            for n in filtered_niches
        ],
        "edges": [
            {
                "id": e.id,
                "source": e.parent_niche_id,
                "target": e.child_niche_id,
                "relation_type": e.relation_type,
            }
            for e in filtered_edges
        ],
    }


@router.get("/niches/feasibility-matrix")
def get_feasibility_matrix(
    market: str = Query(default="US"),
    data_mode: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Return 2-axis Scatter Plot & Decision Table data (PLAN.md §7.4 & §21)."""
    market_code = market.upper()
    effective_mode = data_mode or str(get_setting(db, "data_mode", "demo"))
    trend_rows = keyword_trend_table(db, market_code, data_mode=effective_mode)
    trend_by_kw_id = {r["keyword_id"]: r for r in trend_rows}

    niches = list(db.scalars(select(Niche).order_by(Niche.level.desc(), Niche.id.asc())).all())
    kw_links = list(db.scalars(select(NicheKeyword)).all())
    kw_ids_by_niche: dict[int, list[int]] = {}
    for lk in kw_links:
        kw_ids_by_niche.setdefault(lk.niche_id, []).append(lk.keyword_id)

    points: list[dict[str, Any]] = []
    for n in niches:
        linked_scores: list[float] = []
        for kid in kw_ids_by_niche.get(n.id, []):
            tr = trend_by_kw_id.get(kid)
            if not tr:
                continue
            if tr["trend"]["score"] is not None:
                linked_scores.append(float(tr["trend"]["score"]))
            elif tr["is_breakout"]:
                linked_scores.append(90.0)
            elif tr["top_index"] is not None:
                linked_scores.append(float(tr["top_index"]))
        attraction = (
            n.search_attraction_override
            if n.search_attraction_override is not None
            else (round(sum(linked_scores) / len(linked_scores), 1) if linked_scores else None)
        )
        feasibility = n.feasibility_total if n.feasibility_total > 0 else None
        quad = quadrant_for(attraction, feasibility)
        try:
            scores = json.loads(n.feasibility_scores_json or "{}")
        except json.JSONDecodeError:
            scores = {}
        points.append(
            {
                "niche_id": n.id,
                "name": n.name,
                "slug": n.slug,
                "level": n.level,
                "level_label": n.level_label,
                "search_attraction": attraction,
                "feasibility_total": feasibility,
                "feasibility_scores": scores,
                "quadrant": quad,
            }
        )

    return {
        "market_code": market_code,
        "criteria": FEASIBILITY_CRITERIA,
        "items": points,
    }


@router.get("/niches/{niche_id}")
def get_niche_detail(
    niche_id: int,
    market: str = Query(default="US"),
    data_mode: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    niche = db.get(Niche, niche_id)
    if niche is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy ngách này.")

    market_code = market.upper()
    effective_mode = data_mode or str(get_setting(db, "data_mode", "demo"))
    all_niches = {n.id: n for n in db.scalars(select(Niche)).all()}
    hierarchy_edges = list(
        db.scalars(select(NicheEdge).where(NicheEdge.relation_type == "hierarchy")).all()
    )
    parent_map = {e.child_niche_id: e.parent_niche_id for e in hierarchy_edges}
    children = [
        _serialize_niche(all_niches[e.child_niche_id])
        for e in hierarchy_edges
        if e.parent_niche_id == niche_id and e.child_niche_id in all_niches
    ]

    trend_rows = {
        r["keyword_id"]: r
        for r in keyword_trend_table(db, market_code, data_mode=effective_mode)
    }
    kw_links = db.execute(
        select(NicheKeyword, Keyword)
        .join(Keyword, Keyword.id == NicheKeyword.keyword_id)
        .where(NicheKeyword.niche_id == niche_id)
    ).all()
    linked_keywords: list[dict[str, Any]] = []
    attraction_candidates: list[float] = []
    for link, kw in kw_links:
        tr = trend_rows.get(kw.id)
        if tr and tr["trend"]["score"] is not None:
            attraction_candidates.append(float(tr["trend"]["score"]))
        elif tr and tr["is_breakout"]:
            attraction_candidates.append(90.0)
        linked_keywords.append(
            {
                "keyword_id": kw.id,
                "keyword": kw.original_text,
                "market_code": link.market_code,
                "localized_query": link.localized_query or kw.original_text,
                "trend": tr["trend"] if tr else None,
                "growth_percent": tr["growth_percent"] if tr else None,
                "is_breakout": tr["is_breakout"] if tr else False,
                "top_index": tr["top_index"] if tr else None,
                "sparkline": tr["sparkline"] if tr else [],
            }
        )

    attraction = (
        niche.search_attraction_override
        if niche.search_attraction_override is not None
        else (
            round(sum(attraction_candidates) / len(attraction_candidates), 1)
            if attraction_candidates
            else None
        )
    )
    feasibility = niche.feasibility_total if niche.feasibility_total > 0 else None
    ideas = [
        {
            "id": idea.id,
            "title": idea.title,
            "format_type": idea.format_type,
            "target_market": idea.target_market,
            "hook_angle": idea.hook_angle,
            "outline": idea.outline,
            "status": idea.status,
        }
        for idea in db.scalars(
            select(VideoIdea).where(VideoIdea.niche_id == niche_id).order_by(VideoIdea.id.desc())
        ).all()
    ]
    is_saved = (
        db.scalar(
            select(SavedItem).where(
                SavedItem.item_type == "niche",
                SavedItem.item_id == str(niche.id),
            )
        )
        is not None
    )

    detail = _serialize_niche(niche, linked_keywords)
    detail.update(
        {
            "breadcrumb": _build_breadcrumb(niche.id, all_niches, parent_map),
            "children": children,
            "search_attraction": attraction,
            "quadrant": quadrant_for(attraction, feasibility),
            "criteria": FEASIBILITY_CRITERIA,
            "ideas": ideas,
            "is_saved": is_saved,
        }
    )
    return detail


@router.post("/niches")
def create_niche(payload: CreateNichePayload, db: Session = Depends(get_db)) -> dict[str, Any]:
    parent: Niche | None = None
    level = payload.level
    if payload.parent_niche_id:
        parent = db.get(Niche, payload.parent_niche_id)
        if parent is None:
            raise HTTPException(status_code=404, detail="Không tìm thấy nhánh cha.")
        level = min(parent.level + 1, 6)

    niche = Niche(
        name=payload.name.strip(),
        slug=_unique_slug(db, payload.name),
        level=level,
        level_label=LEVEL_LABELS.get(level, "Ngách"),
        description=payload.description.strip(),
        market_code=payload.market_code.upper(),
        source_type=payload.source_type,
        position_x=parent.position_x + 260 if parent else payload.position_x,
        position_y=parent.position_y + 110 if parent else payload.position_y,
    )
    db.add(niche)
    db.flush()

    if parent:
        db.add(NicheEdge(parent_niche_id=parent.id, child_niche_id=niche.id, relation_type="hierarchy"))

    target_for_keywords = niche
    if payload.child_name.strip():
        child_level = min(niche.level + 1, 6)
        child = Niche(
            name=payload.child_name.strip(),
            slug=_unique_slug(db, payload.child_name),
            level=child_level,
            level_label=LEVEL_LABELS.get(child_level, "Ngách nhỏ"),
            market_code=payload.market_code.upper(),
            source_type="manual",
            position_x=niche.position_x + 260,
            position_y=niche.position_y + 90,
        )
        db.add(child)
        db.flush()
        db.add(NicheEdge(parent_niche_id=niche.id, child_niche_id=child.id, relation_type="hierarchy"))
        target_for_keywords = child

    default_lang = MARKET_LANG.get(payload.market_code.upper(), "en")
    for raw_kw in [k.strip() for k in payload.keywords_csv.split(",") if k.strip()]:
        kw = get_or_create_keyword(
            db,
            raw_kw,
            detect_language(raw_kw, default_lang),
            market_code=payload.market_code.upper(),
            source="manual",
            category=target_for_keywords.name,
        )
        db.add(
            NicheKeyword(
                niche_id=target_for_keywords.id,
                keyword_id=kw.id,
                market_code=payload.market_code.upper(),
                localized_query=raw_kw,
                relevance_note="Tạo thủ công từ Bản đồ ngách",
            )
        )

    db.commit()
    return _serialize_niche(niche)


@router.patch("/niches/{niche_id}")
def update_niche(niche_id: int, payload: UpdateNichePayload, db: Session = Depends(get_db)) -> dict[str, Any]:
    niche = db.get(Niche, niche_id)
    if niche is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy ngách.")
    if payload.name is not None and payload.name.strip():
        niche.name = payload.name.strip()
    if payload.description is not None:
        niche.description = payload.description.strip()
    if payload.level is not None:
        niche.level = max(1, min(6, payload.level))
        niche.level_label = LEVEL_LABELS.get(niche.level, "Ngách")
    if payload.position_x is not None:
        niche.position_x = payload.position_x
    if payload.position_y is not None:
        niche.position_y = payload.position_y
    if payload.is_collapsed is not None:
        niche.is_collapsed = payload.is_collapsed
    db.commit()
    return _serialize_niche(niche)


@router.delete("/niches/{niche_id}")
def delete_niche(niche_id: int, db: Session = Depends(get_db)) -> dict[str, Any]:
    niche = db.get(Niche, niche_id)
    if niche is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy ngách.")
    db.delete(niche)
    db.commit()
    return {"deleted_id": niche_id}


@router.post("/niches/edges")
def create_niche_edge(payload: CreateEdgePayload, db: Session = Depends(get_db)) -> dict[str, Any]:
    if payload.parent_niche_id == payload.child_niche_id:
        raise HTTPException(status_code=400, detail="Không thể nối một ngách với chính nó.")
    existing = db.scalar(
        select(NicheEdge).where(
            NicheEdge.parent_niche_id == payload.parent_niche_id,
            NicheEdge.child_niche_id == payload.child_niche_id,
        )
    )
    if existing:
        return {
            "id": existing.id,
            "source": existing.parent_niche_id,
            "target": existing.child_niche_id,
            "relation_type": existing.relation_type,
        }
    edge = NicheEdge(
        parent_niche_id=payload.parent_niche_id,
        child_niche_id=payload.child_niche_id,
        relation_type=payload.relation_type,
    )
    db.add(edge)
    db.commit()
    return {
        "id": edge.id,
        "source": edge.parent_niche_id,
        "target": edge.child_niche_id,
        "relation_type": edge.relation_type,
    }


@router.delete("/niches/edges/{edge_id}")
def delete_niche_edge(edge_id: int, db: Session = Depends(get_db)) -> dict[str, Any]:
    db.execute(delete(NicheEdge).where(NicheEdge.id == edge_id))
    db.commit()
    return {"deleted_id": edge_id}


@router.post("/niches/{niche_id}/keywords")
def link_keyword_to_niche(
    niche_id: int,
    payload: LinkKeywordPayload,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    niche = db.get(Niche, niche_id)
    if niche is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy ngách.")
    mkt = payload.market_code.upper()
    kw = get_or_create_keyword(
        db,
        payload.keyword_text,
        detect_language(payload.keyword_text, MARKET_LANG.get(mkt, "en")),
        market_code=mkt,
        source="manual",
        category=niche.name,
    )
    existing = db.scalar(
        select(NicheKeyword).where(
            NicheKeyword.niche_id == niche.id,
            NicheKeyword.keyword_id == kw.id,
            NicheKeyword.market_code == mkt,
        )
    )
    if not existing:
        db.add(
            NicheKeyword(
                niche_id=niche.id,
                keyword_id=kw.id,
                market_code=mkt,
                localized_query=payload.keyword_text.strip(),
                relevance_note=payload.relevance_note,
            )
        )
        db.commit()
    return {"niche_id": niche.id, "keyword_id": kw.id, "keyword": kw.original_text, "market_code": mkt}


@router.put("/niches/{niche_id}/feasibility")
def save_niche_feasibility(
    niche_id: int,
    payload: FeasibilityPayload,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Save 6-criteria self-assessment (PDF p.19: 4*(c1..c4) + 2*(c5..c6) out of 100)."""
    niche = db.get(Niche, niche_id)
    if niche is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy ngách.")

    clamped = {k: clamp_score(v) for k, v in payload.scores.items()}
    total = compute_feasibility(clamped) or 0.0
    niche.feasibility_scores_json = json.dumps(clamped)
    niche.feasibility_total = total
    if payload.search_attraction_override is not None:
        niche.search_attraction_override = payload.search_attraction_override

    board = db.scalar(select(ResearchBoard).order_by(ResearchBoard.id.asc()))
    if board and (payload.collection_name or payload.note):
        saved = db.scalar(
            select(SavedItem).where(
                SavedItem.board_id == board.id,
                SavedItem.item_type == "niche",
                SavedItem.item_id == str(niche.id),
            )
        )
        meta = {
            "feasibility_total": total,
            "scores": clamped,
            "note": payload.note,
            "collection": payload.collection_name,
        }
        if saved is None:
            db.add(
                SavedItem(
                    board_id=board.id,
                    item_type="niche",
                    item_id=str(niche.id),
                    label=niche.name,
                    subtitle=payload.collection_name or niche.level_label,
                    market_code=niche.market_code,
                    research_status=payload.research_status,
                    decision_label="Thử nghiệm" if total >= 65 else "Theo dõi",
                    metadata_json=json.dumps(meta, ensure_ascii=False),
                )
            )
        else:
            saved.research_status = payload.research_status
            if payload.collection_name:
                saved.subtitle = payload.collection_name
            saved.metadata_json = json.dumps(meta, ensure_ascii=False)

    db.commit()
    return {
        "niche_id": niche.id,
        "feasibility_scores": clamped,
        "feasibility_total": total,
        "quadrant": quadrant_for(niche.search_attraction_override, total),
    }
