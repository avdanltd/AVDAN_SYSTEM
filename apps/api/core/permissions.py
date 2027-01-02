"""Who may do what in the admin portal.

One table, `ROLE_PERMISSIONS`, is the only place that says what each staff role can do. The API
checks it on every admin endpoint (`require_permission`), and the admin web app reads the same list
from `/auth/me` to hide menu items and block pages. The server is the authority: a page that is
hidden but whose address is typed in by hand still gets a 403 from the API.

A permission is `"<module>:<action>"`. The usual actions are `view` and `edit`; a few modules have
extra ones (`vendors:approve`, `orders:status`, `users:phone`, ...) where a role may do one part of
a module but not the rest. Least access: a role gets only what its work needs.
"""
from __future__ import annotations

from collections.abc import Callable

from fastapi import Depends

from core.dependencies import CurrentUser, get_current_user
from core.exceptions import ForbiddenException
from core.roles import normalize_role

SUPER_ADMIN = "super_admin"
CUSTOMER_SERVICE = "customer_service"
SALES = "sales"
LOGISTICS = "logistics"
FINANCE = "finance"
MARKETING = "marketing"

# Roles that sign in to the admin portal. (`agent` = hub agent and `rider` are field roles with
# their own apps; they are not here.)
STAFF_ROLES: tuple[str, ...] = (SUPER_ADMIN, CUSTOMER_SERVICE, SALES, LOGISTICS, FINANCE, MARKETING)

ROLE_LABELS = {
    SUPER_ADMIN: "Super Admin",
    CUSTOMER_SERVICE: "Customer Service",
    SALES: "Sales",
    LOGISTICS: "Logistics",
    FINANCE: "Finance",
    MARKETING: "Marketing",
    "agent": "Hub Agent",
    "rider": "Rider",
    "vendor": "Vendor",
    "customer": "Customer",
}

# What each role can reach, in words, for the "Create staff" form.
ROLE_DESCRIPTIONS = {
    SUPER_ADMIN: "Full access to everything, including staff, roles, Config and approvals.",
    CUSTOMER_SERVICE: "Support inbox and disputes (respond only). View-only on orders, vendors, products, "
                      "dispatch and users, with contact details hidden.",
    SALES: "Vendors (approve, edit, suspend), products and categories. View-only on orders, "
           "dispatch and sales figures.",
    LOGISTICS: "Dispatch, hubs and delivery status updates. View-only on vendors, products and "
               "customer delivery details.",
    FINANCE: "Access to Payouts, Escrow and Financial Tracker, plus full financial dashboards. "
             "View-only on orders, vendors and disputes.",
    MARKETING: "Promotions and draft push notifications (Super Admin approves). View-only on "
               "products, vendors, orders and campaign figures.",
    "agent": "Hub agent: receives and checks parcels at a hub. Not an admin portal role.",
    "rider": "Rider: delivers orders from the rider app. Not an admin portal role.",
}


def _view(*modules: str) -> set[str]:
    return {f"{m}:view" for m in modules}


def _full(*modules: str) -> set[str]:
    return {f"{m}:{a}" for m in modules for a in ("view", "edit")}


# Every permission that exists. Super Admin holds all of them.
ALL_PERMISSIONS: frozenset[str] = frozenset(
    _full("support", "dispatch", "vendors", "products", "categories", "hubs", "reviews", "payouts",
          "escrow", "finance", "config", "promotions")
    | _view("dashboard", "analytics", "disputes", "orders", "users", "audit")
    | {
        "dashboard:money",       # money figures on the dashboard
        "analytics:money",       # money figures in analytics
        "disputes:respond",      # reply on a dispute
        "disputes:resolve",      # decide a dispute (refund / release)
        "vendors:approve",       # approve, suspend, reject or delete a vendor
        "vendors:restore",       # bring a deleted vendor back (Super Admin only)
        "vendors:sensitive",     # change commission and payout / bank details
        "vendors:bank",          # see payout / bank details
        "products:delete",
        "orders:status",         # move an order along (picked up, in transit, delivered ...)
        "orders:override",       # force any status, cancel
        "users:phone",           # unmasked phone
        "users:email",           # unmasked email
        "users:money",           # spending / earnings figures
        "users:manage",          # suspend / reactivate accounts
        "staff:manage",          # see, create, suspend staff and change their roles
        "promotions:approve",    # approve and activate a promotion
        "promotions:finance",    # second approval above the budget limit
        "notifications:draft",
        "notifications:send",
    }
)

ROLE_PERMISSIONS: dict[str, frozenset[str]] = {
    SUPER_ADMIN: ALL_PERMISSIONS,
    CUSTOMER_SERVICE: frozenset(
        _full("support")
        | _view("disputes", "dispatch", "vendors", "products", "orders", "categories", "reviews",
                "hubs", "users", "promotions")
        | {"disputes:respond"}
    ),
    SALES: frozenset(
        _full("vendors", "products", "categories")
        | _view("dashboard", "analytics", "orders", "reviews", "hubs", "dispatch", "users", "promotions")
        | {"vendors:approve"}
    ),
    LOGISTICS: frozenset(
        _full("dispatch", "hubs")
        | _view("dashboard", "analytics", "orders", "vendors", "products", "users", "reviews")
        | {"orders:status", "users:phone"}
    ),
    FINANCE: frozenset(
        _full("payouts", "escrow", "finance")
        | _view("dashboard", "analytics", "orders", "vendors", "products", "categories", "dispatch",
                "hubs", "users", "reviews", "disputes", "promotions")
        | {"dashboard:money", "analytics:money", "vendors:bank", "users:money", "promotions:finance"}
    ),
    MARKETING: frozenset(
        _full("promotions")
        | _view("dashboard", "analytics", "products", "vendors", "categories", "orders", "reviews", "users")
        | {"notifications:draft"}
    ),
}


def roles_with(permission: str) -> list[str]:
    """Staff roles that hold `permission` (who to notify, who to list)."""
    return [r for r, held in ROLE_PERMISSIONS.items() if permission in held]


def is_staff(role: str) -> bool:
    return normalize_role(role) in STAFF_ROLES


def permissions_for(role: str) -> frozenset[str]:
    return ROLE_PERMISSIONS.get(normalize_role(role), frozenset())


def can(role: str, permission: str) -> bool:
    return permission in permissions_for(role)


def require_role_or_permission(roles: tuple[str, ...], *permissions: str) -> Callable[[CurrentUser], CurrentUser]:
    """Allow named non-staff roles (say `vendor`) or a staff role holding one of `permissions`."""
    def dependency(current_user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        if current_user.role in roles:
            return current_user
        held = permissions_for(current_user.role)
        if not any(p in held for p in permissions):
            raise ForbiddenException("Your role does not have access to this")
        return current_user

    dependency.permissions = permissions  # type: ignore[attr-defined]
    return dependency


def require_staff() -> Callable[[CurrentUser], CurrentUser]:
    """Any admin portal role."""
    def dependency(current_user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        if not is_staff(current_user.role):
            raise ForbiddenException("This area is for staff only")
        return current_user

    dependency.permissions = ()  # type: ignore[attr-defined]
    return dependency


def require_permission(*permissions: str) -> Callable[[CurrentUser], CurrentUser]:
    """Allow the request when the caller's role holds at least one of `permissions`."""
    def dependency(current_user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        held = permissions_for(current_user.role)
        if not any(p in held for p in permissions):
            raise ForbiddenException("Your role does not have access to this")
        return current_user

    dependency.permissions = permissions  # type: ignore[attr-defined]  # read by the access tests
    return dependency


def mask_email(email: str | None) -> str | None:
    if not email or "@" not in email:
        return email
    name, _, domain = email.partition("@")
    return f"{name[:1]}{'•' * 4}@{domain}"


def mask_phone(phone: str | None) -> str | None:
    if not phone:
        return phone
    return f"{'•' * max(len(phone) - 3, 3)}{phone[-3:]}"
