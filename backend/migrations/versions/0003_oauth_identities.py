"""Persist external OAuth identities."""

from alembic import op
import sqlalchemy as sa

revision = "0003_oauth_identities"
down_revision = "0002_scan_log_category"
branch_labels = None
depends_on = None


def upgrade():
    inspector = sa.inspect(op.get_bind())
    if "oauth_identities" in inspector.get_table_names():
        return
    op.create_table(
        "oauth_identities",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("user_id", sa.String(length=36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("provider", sa.String(length=16), nullable=False),
        sa.Column("subject", sa.String(length=255), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("provider", "subject", name="uq_oauth_provider_subject"),
    )
    op.create_index("ix_oauth_identities_user_id", "oauth_identities", ["user_id"])


def downgrade():
    inspector = sa.inspect(op.get_bind())
    if "oauth_identities" in inspector.get_table_names():
        op.drop_table("oauth_identities")
