import asyncio
import logging
from collections.abc import AsyncGenerator, Callable, Coroutine

from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import Session

from core.config import settings

# Connection pool formula: floor(max_connections / (pods × workers)) − 5
# MVP: floor(100 / (4 pods × 2 workers)) − 5 = 7
_POOL_SIZE = 7
_MAX_OVERFLOW = 2

engine = create_async_engine(
    settings.database_url,
    pool_size=_POOL_SIZE,
    max_overflow=_MAX_OVERFLOW,
    pool_pre_ping=True,
    echo=not settings.is_production,
)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
)


# ── After-commit side effects ────────────────────────────────────────────────
# Anything that tells another process about a change (a websocket message, a Celery job) has to
# wait until the change is committed, or the receiver reads the old row, or hears about a change
# that was then rolled back.

logger = logging.getLogger(__name__)
_AFTER_COMMIT = "after_commit_actions"
_background: set[asyncio.Task] = set()  # keeps fire-and-forget tasks from being garbage collected


def after_commit(session: AsyncSession, action: Callable[[], object]) -> None:
    """Run `action` once the session's outer transaction commits; dropped on rollback."""
    session.info.setdefault(_AFTER_COMMIT, []).append(action)


def in_thread_after_commit(session: AsyncSession, call: Callable[[], object]) -> None:
    """For blocking calls such as Celery's `apply_async`: run off the event loop, after commit."""
    after_commit(session, lambda: asyncio.get_running_loop().run_in_executor(None, call))


def spawn(coro: Coroutine) -> None:
    task = asyncio.get_running_loop().create_task(coro)
    _background.add(task)
    task.add_done_callback(_background.discard)


async def drain_background() -> None:
    """For workers, whose event loop closes as soon as the task body returns."""
    loop = asyncio.get_running_loop()
    pending = [t for t in _background if t.get_loop() is loop]
    if pending:
        await asyncio.gather(*pending, return_exceptions=True)


@event.listens_for(Session, "after_commit")
def _run_after_commit(session: Session) -> None:
    if session.get_nested_transaction() is not None:
        return  # only a savepoint was released; the outer transaction can still roll back
    for action in session.info.pop(_AFTER_COMMIT, []):
        try:
            action()
        except Exception:  # a side effect must never fail a request whose data is already saved
            logger.warning("After-commit action failed", exc_info=True)


@event.listens_for(Session, "after_transaction_end")
def _drop_uncommitted(session: Session, transaction) -> None:  # type: ignore[no-untyped-def]
    if transaction.parent is None:
        session.info.pop(_AFTER_COMMIT, None)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
