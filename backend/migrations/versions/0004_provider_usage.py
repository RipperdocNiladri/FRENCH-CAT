"""Track OpenRouter requests and returned token usage."""

from alembic import op
import sqlalchemy as sa

revision = "0004_provider_usage"
down_revision = "0003_oauth_identities"
branch_labels = None
depends_on = None


def upgrade():
    inspector = sa.inspect(op.get_bind())
    if "provider_usage_records" in inspector.get_table_names():
        return
    op.create_table(
        "provider_usage_records",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("user_id", sa.String(length=36), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("provider", sa.String(length=24), nullable=False, server_default="openrouter"),
        sa.Column("model", sa.String(length=160), nullable=False),
        sa.Column("input_tokens", sa.Integer(), nullable=True),
        sa.Column("output_tokens", sa.Integer(), nullable=True),
        sa.Column("total_tokens", sa.Integer(), nullable=True),
        sa.Column("response_latency_ms", sa.Float(), nullable=False),
        sa.Column("provider_status", sa.Integer(), nullable=True),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("error_code", sa.String(length=48), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_provider_usage_records_user_id", "provider_usage_records", ["user_id"])
    op.create_index("ix_provider_usage_records_created_at", "provider_usage_records", ["created_at"])


def downgrade():
    inspector = sa.inspect(op.get_bind())
    if "provider_usage_records" in inspector.get_table_names():
        op.drop_table("provider_usage_records")
