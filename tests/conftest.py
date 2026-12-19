from __future__ import annotations

from collections.abc import Generator

import pytest
from sqlalchemy.orm import Session, sessionmaker

from backend.database.connection import Base, build_engine
from backend.database.seed import seed_initial_data


@pytest.fixture()
def db() -> Generator[Session, None, None]:
    engine = build_engine("sqlite:///:memory:")
    Base.metadata.create_all(bind=engine)
    session_factory = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)
    session = session_factory()
    seed_initial_data(session)
    try:
        yield session
    finally:
        session.close()
        engine.dispose()
