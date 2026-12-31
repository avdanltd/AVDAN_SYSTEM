"""Write the role/permission table to `packages/types/src/permissions.ts`, so the admin web app
(menu, route guard in proxy.ts) reads the same table as the API. Run after editing
`core/permissions.py`; a test fails if the file is out of date.

    cd apps/api && uv run python scripts/export_permissions.py
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from core.permissions import (
    ALL_PERMISSIONS,
    ROLE_DESCRIPTIONS,
    ROLE_LABELS,
    ROLE_PERMISSIONS,
    STAFF_ROLES,
)

TARGET = Path(__file__).resolve().parents[3] / "packages" / "types" / "src" / "permissions.ts"


def render() -> str:
    perms = {role: sorted(held) for role, held in ROLE_PERMISSIONS.items()}
    return (
        "// GENERATED from apps/api/core/permissions.py by apps/api/scripts/export_permissions.py.\n"
        "// Do not edit by hand: change the Python table and run the script.\n\n"
        f"export const STAFF_ROLES = {json.dumps(list(STAFF_ROLES))} as const\n"
        "export type StaffRole = (typeof STAFF_ROLES)[number]\n\n"
        f"export const ROLE_LABELS: Record<string, string> = {json.dumps(ROLE_LABELS, indent=2)}\n\n"
        f"export const ROLE_DESCRIPTIONS: Record<string, string> = {json.dumps(ROLE_DESCRIPTIONS, indent=2)}\n\n"
        f"export const ROLE_PERMISSIONS: Record<string, readonly string[]> = {json.dumps(perms, indent=2)}\n\n"
        f"export const ALL_PERMISSIONS: readonly string[] = {json.dumps(sorted(ALL_PERMISSIONS), indent=2)}\n\n"
        "/** Old names an unexpired sign-in may still carry. */\n"
        "const LEGACY: Record<string, string> = { admin: 'super_admin', support: 'customer_service' }\n\n"
        "export function normalizeRole(role: string | null | undefined): string {\n"
        "  return LEGACY[role ?? ''] ?? role ?? ''\n"
        "}\n\n"
        "export function isStaffRole(role: string | null | undefined): boolean {\n"
        "  return (STAFF_ROLES as readonly string[]).includes(normalizeRole(role))\n"
        "}\n\n"
        "/** True when the role holds at least one of the permissions. */\n"
        "export function roleCan(role: string | null | undefined, ...permissions: string[]): boolean {\n"
        "  const held = ROLE_PERMISSIONS[normalizeRole(role)] ?? []\n"
        "  return permissions.some((p) => held.includes(p))\n"
        "}\n"
    )


if __name__ == "__main__":
    TARGET.write_text(render())
    print(f"wrote {TARGET}")
