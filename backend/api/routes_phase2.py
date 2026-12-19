"""Phase 2 REST endpoints: Trend Alerts, Chapter 14 AI Assistant, and Manual Performance Lab."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from backend.database.connection import get_db
from backend.services.alerts_service import clear_alerts, dismiss_alert, list_alerts

router = APIRouter(prefix="/api", tags=["phase2"])


@router.get("/alerts")
def get_alerts_endpoint(
    market: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return list_alerts(db, market_code=market)


@router.post("/alerts/{alert_id}/dismiss")
def dismiss_alert_endpoint(
    alert_id: str,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return dismiss_alert(db, alert_id)


@router.post("/alerts/clear")
def clear_alerts_endpoint(
    market: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return clear_alerts(db, market_code=market)
