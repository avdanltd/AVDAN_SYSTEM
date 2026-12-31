"""Split the two staff roles into the six admin portal roles.

`admin` becomes `super_admin` and `support` becomes `customer_service`, so nobody loses access.
Sales, Logistics, Finance and Marketing are new and start empty. Downgrade maps the two back and
folds any new role into `support` (the narrowest old staff role)."""
import sqlalchemy as sa
from alembic import op

revision = "0047"
down_revision = "0046"
branch_labels = None
depends_on = None


def upgrade() -> None:
    conn = op.get_bind()
    conn.execute(sa.text("UPDATE users SET role = 'super_admin' WHERE role = 'admin'"))
    conn.execute(sa.text("UPDATE users SET role = 'customer_service' WHERE role = 'support'"))


def downgrade() -> None:
    conn = op.get_bind()
    conn.execute(sa.text("UPDATE users SET role = 'admin' WHERE role = 'super_admin'"))
    conn.execute(sa.text(
        "UPDATE users SET role = 'support' WHERE role IN "
        "('customer_service', 'sales', 'logistics', 'finance', 'marketing')"
    ))
