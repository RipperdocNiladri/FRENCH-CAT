"""Persistent account and product records."""

import uuid

from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    email = Column(String(320), unique=True, nullable=False, index=True)
    name = Column(String(120), nullable=False)
    password_hash = Column(String(255), nullable=False)
    organization = Column(String(160), nullable=False, default="Personal Workspace")
    role = Column(String(80), nullable=False, default="Security Lead")
    is_verified = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())

    sessions = relationship("AuthSession", back_populates="user", cascade="all, delete-orphan")
    projects = relationship("Project", back_populates="user", cascade="all, delete-orphan")


class VerificationCode(Base):
    __tablename__ = "verification_codes"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    purpose = Column(String(24), nullable=False)
    code_hash = Column(String(64), nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    attempts = Column(Integer, nullable=False, default=0)
    consumed = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())


class AuthSession(Base):
    __tablename__ = "auth_sessions"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    token_hash = Column(String(64), unique=True, nullable=False, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    revoked = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())

    user = relationship("User", back_populates="sessions")


class OAuthIdentity(Base):
    __tablename__ = "oauth_identities"
    __table_args__ = (UniqueConstraint("provider", "subject", name="uq_oauth_provider_subject"),)

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    provider = Column(String(16), nullable=False)
    subject = Column(String(255), nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())


class Project(Base):
    __tablename__ = "projects"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    description = Column(String(1000), nullable=False, default="")
    environment = Column(String(20), nullable=False, default="production")
    provider = Column(String(120), nullable=False, default="")
    status = Column(String(12), nullable=False, default="active")
    policy_preset = Column(String(20), nullable=False, default="strict")
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())

    user = relationship("User", back_populates="projects")
    policies = relationship("SecurityPolicy", back_populates="project", cascade="all, delete-orphan")


class SecurityPolicy(Base):
    __tablename__ = "security_policies"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    project_id = Column(ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    block_threshold = Column(Float, nullable=False, default=65)
    review_threshold = Column(Float, nullable=False, default=32)
    options = Column(JSON, nullable=False, default=dict)
    version = Column(Integer, nullable=False, default=1)
    updated_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now())

    project = relationship("Project", back_populates="policies")


class ApiKey(Base):
    __tablename__ = "api_keys"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    project_id = Column(ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    key_hash = Column(String(64), unique=True, nullable=False, index=True)
    masked_key = Column(String(100), nullable=False)
    environment = Column(String(20), nullable=False)
    permissions = Column(JSON, nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    last_used_at = Column(DateTime(timezone=True))
    revoked = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())


class ScanLog(Base):
    __tablename__ = "scan_logs"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    project_id = Column(ForeignKey("projects.id", ondelete="SET NULL"), index=True)
    environment = Column(String(20), nullable=False, default="production")
    source = Column(String(24), nullable=False, default="scanner")
    prompt = Column(Text, nullable=False)
    verdict = Column(String(16), nullable=False)
    risk_score = Column(Float, nullable=False)
    category = Column(String(64), nullable=False, default="Prompt Injection")
    reason = Column(Text, nullable=False)
    layer_scores = Column(JSON, nullable=False, default=dict)
    latency_ms = Column(Float, nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now(), index=True)


class ChatConversation(Base):
    __tablename__ = "chat_conversations"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(160), nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now())


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    conversation_id = Column(ForeignKey("chat_conversations.id", ondelete="CASCADE"), nullable=False, index=True)
    role = Column(String(12), nullable=False)
    content = Column(Text, nullable=False)
    verdict = Column(String(16), nullable=False)
    risk_score = Column(Float, nullable=False)
    scan_data = Column(JSON)
    output_guard_passed = Column(Boolean)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())


class ContactSubmission(Base):
    __tablename__ = "contact_submissions"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String(120), nullable=False)
    email = Column(String(320), nullable=False)
    topic = Column(String(120), nullable=False)
    message = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())


class Subscription(Base):
    __tablename__ = "subscriptions"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True, index=True)
    plan = Column(String(24), nullable=False, default="free")
    status = Column(String(24), nullable=False, default="inactive")
    provider = Column(String(24))
    provider_customer_id = Column(String(160))
    provider_subscription_id = Column(String(160), unique=True)
    expires_at = Column(DateTime(timezone=True))
    updated_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now())


class PaymentRecord(Base):
    __tablename__ = "payment_records"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    provider = Column(String(24), nullable=False)
    provider_payment_id = Column(String(160), unique=True, nullable=False)
    amount_minor = Column(Integer, nullable=False)
    currency = Column(String(3), nullable=False)
    status = Column(String(24), nullable=False)
    plan = Column(String(24), nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())


class UsageRecord(Base):
    __tablename__ = "usage_records"
    __table_args__ = (UniqueConstraint("subject_key", "usage_date", name="uq_usage_subject_date"),)

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    subject_key = Column(String(80), nullable=False)
    usage_date = Column(Date, nullable=False)
    tokens = Column(Integer, nullable=False, default=0)
    requests = Column(Integer, nullable=False, default=0)


class ProviderUsageRecord(Base):
    __tablename__ = "provider_usage_records"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(ForeignKey("users.id", ondelete="SET NULL"), index=True)
    provider = Column(String(24), nullable=False, default="openrouter")
    model = Column(String(160), nullable=False)
    input_tokens = Column(Integer)
    output_tokens = Column(Integer)
    total_tokens = Column(Integer)
    response_latency_ms = Column(Float, nullable=False)
    provider_status = Column(Integer)
    status = Column(String(24), nullable=False)
    error_code = Column(String(48))
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now(), index=True)
