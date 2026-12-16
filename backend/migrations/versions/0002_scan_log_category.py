"""Persist normalized threat categories for scan telemetry."""

from alembic import op
import sqlalchemy as sa

revision = "0002_scan_log_category"
down_revision = "0001_initial_schema"
branch_labels = None
depends_on = None


def upgrade():
    inspector = sa.inspect(op.get_bind())
    columns = {column["name"] for column in inspector.get_columns("scan_logs")}
    if "category" not in columns:
        op.add_column(
            "scan_logs",
            sa.Column("category", sa.String(length=64), nullable=False, server_default="Prompt Injection"),
        )
    op.execute(
        "UPDATE scan_logs SET category = CASE "
        "WHEN verdict = 'ALLOW' THEN 'Benign Query' "
        "WHEN lower(reason) LIKE '%jailbreak%' THEN 'Jailbreak Attempt' "
        "WHEN lower(reason) LIKE '%system prompt%' OR lower(reason) LIKE '%extraction%' "
        "THEN 'System Prompt Extraction' "
        "WHEN lower(reason) LIKE '%indirect%' OR lower(reason) LIKE '%delimiter%' "
        "THEN 'Indirect Prompt Injection' "
        "WHEN lower(reason) LIKE '%tool%' OR lower(reason) LIKE '%shell%' OR lower(reason) LIKE '%sql%' "
        "THEN 'Unauthorized Tool Usage' "
        "WHEN lower(reason) LIKE '%secret%' OR lower(reason) LIKE '%credential%' "
        "THEN 'Sensitive Data Exposure' "
        "ELSE 'Prompt Injection' END"
    )


def downgrade():
    inspector = sa.inspect(op.get_bind())
    columns = {column["name"] for column in inspector.get_columns("scan_logs")}
    if "category" in columns:
        op.drop_column("scan_logs", "category")
