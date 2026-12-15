"""One payment can cover several orders (one per store): an escrow row per order, one provider reference.

The unique key moves from (provider, provider_ref) to (provider, provider_ref, order_id), so a
single Paystack reference can be held against each order it paid for while a reference still can't
be recorded twice for the same order."""
from alembic import op

revision = "0040"
down_revision = "0039"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_constraint("uq_escrow_provider_ref", "escrow_transactions", type_="unique")
    op.create_unique_constraint(
        "uq_escrow_provider_ref_order", "escrow_transactions", ["provider", "provider_ref", "order_id"]
    )


def downgrade() -> None:
    op.drop_constraint("uq_escrow_provider_ref_order", "escrow_transactions", type_="unique")
    op.create_unique_constraint("uq_escrow_provider_ref", "escrow_transactions", ["provider", "provider_ref"])
