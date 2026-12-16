"""A client that writes and immediately refetches must see the write, so `get_db` has to commit
before the response leaves. FastAPI 0.115 closes `yield` dependencies before sending; 0.118 moved
that to after sending. This test fails if an upgrade (or a change to `get_db`) flips the order."""
from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.testclient import TestClient

import core.database
from core.database import get_db
from main import create_app


def test_get_db_commits_before_the_response_is_sent(monkeypatch) -> None:  # type: ignore[no-untyped-def]
    events: list[str] = []

    class RecordingSession(AsyncSession):
        async def commit(self) -> None:
            events.append("commit")

    monkeypatch.setattr(core.database, "AsyncSessionLocal", RecordingSession)

    app = create_app()

    @app.post("/_probe")
    async def probe(db: AsyncSession = Depends(get_db)) -> dict[str, bool]:
        return {"ok": True}

    async def recording_app(scope, receive, send) -> None:  # type: ignore[no-untyped-def]
        async def recording_send(message) -> None:  # type: ignore[no-untyped-def]
            if message["type"] == "http.response.start":
                events.append("response")
            await send(message)

        await app(scope, receive, recording_send)

    with TestClient(recording_app) as client:
        assert client.post("/_probe").status_code == 200

    assert events == ["commit", "response"]
