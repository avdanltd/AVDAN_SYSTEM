"""Role names that have changed over time (kept apart so `dependencies` and `permissions` can both use it)."""

# Names used before the staff roles were split. Tokens issued under them stay valid until they expire.
LEGACY_ROLES = {"admin": "super_admin", "support": "customer_service"}


def normalize_role(role: str) -> str:
    """The current name of a role (an old token may still say `admin` / `support`)."""
    return LEGACY_ROLES.get(role, role)
