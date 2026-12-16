"""Outside production, nothing may write to a bucket that is not marked as a development one."""
from __future__ import annotations

import asyncio

import pytest

from core.config import settings
from core.exceptions import AppError
from services.storage.service import StorageService


def _configure(monkeypatch: pytest.MonkeyPatch, bucket: str, environment: str, allow: bool = False) -> None:
    for name, value in {
        "r2_account_id": "acct",
        "r2_access_key_id": "key",
        "r2_secret_access_key": "secret",
        "r2_bucket": bucket,
        "environment": environment,
        "r2_allow_nonproduction_writes": allow,
    }.items():
        monkeypatch.setattr(settings, name, value)


def _presign() -> dict:
    return asyncio.run(StorageService().create_upload_url("products", "image/jpeg", 10))


@pytest.mark.parametrize("environment", ["development", "test", "staging"])
def test_every_write_to_an_unmarked_bucket_is_refused(monkeypatch: pytest.MonkeyPatch, environment: str) -> None:
    _configure(monkeypatch, "avdan-media", environment)
    svc = StorageService()
    writes = [
        svc.create_upload_url("products", "image/jpeg", 10),
        svc.put_object("qa-evidence", b"x", "image/jpeg", "order"),
        svc.replace_object("products/a.jpg", b"x", "image/jpeg"),
        svc.delete_object("products/a.jpg"),
    ]
    for write in writes:
        with pytest.raises(AppError) as error:
            asyncio.run(write)
        assert error.value.code == "STORAGE_BUCKET_PROTECTED"


@pytest.mark.parametrize(
    ("bucket", "environment", "allow"),
    [
        ("avdan-media", "production", False),
        ("avdan-media-dev", "development", False),
        ("avdan-media", "development", True),
    ],
)
def test_allowed_writes(monkeypatch: pytest.MonkeyPatch, bucket: str, environment: str, allow: bool) -> None:
    # Presigning is local signing, so this never touches the network.
    _configure(monkeypatch, bucket, environment, allow)
    assert bucket in _presign()["upload_url"]
