from dataclasses import replace
from types import SimpleNamespace
from unittest.mock import Mock

from fastapi import HTTPException, Response
import pytest

from app import security, workspace_api
from app.config import settings, validate_runtime_settings


@pytest.mark.parametrize("environment", ["", "unknown", "prod"])
def test_runtime_requires_an_explicit_supported_environment(environment):
    config = replace(settings, environment=environment)

    with pytest.raises(RuntimeError, match="ENVIRONMENT must be explicitly set"):
        validate_runtime_settings(config)


@pytest.mark.parametrize("environment", ["staging", "production"])
@pytest.mark.parametrize(
    "session_secret",
    [
        "",
        "short",
        "local-development-only-change-this-secret",
        "replace-with-a-random-secret-at-least-32-characters",
    ],
)
def test_deployed_environments_reject_missing_weak_or_placeholder_session_secrets(
    environment, session_secret
):
    config = replace(
        settings,
        environment=environment,
        session_secret=session_secret,
    )

    with pytest.raises(RuntimeError, match="SESSION_SECRET must be a non-placeholder"):
        validate_runtime_settings(config)


@pytest.mark.parametrize("environment", ["staging", "production"])
def test_deployed_environments_accept_a_configured_session_secret(environment):
    config = replace(
        settings,
        environment=environment,
        session_secret="a-different-long-session-secret-value-123456",
    )

    validate_runtime_settings(config)


@pytest.mark.parametrize(
    ("environment", "secure"),
    [("development", False), ("test", True), ("staging", True), ("production", True)],
)
def test_session_cookie_is_secure_outside_development(monkeypatch, environment, secure):
    monkeypatch.setattr(
        workspace_api,
        "settings",
        replace(settings, environment=environment),
    )
    response = Response()

    workspace_api.set_session_cookie(response, "local-test-token")

    assert ("; secure" in response.headers["set-cookie"].lower()) is secure


def test_oauth_state_cookie_is_secure_outside_development(monkeypatch):
    monkeypatch.setattr(
        workspace_api,
        "settings",
        replace(settings, environment="staging"),
    )
    monkeypatch.setattr(
        workspace_api,
        "_oauth_config",
        lambda _provider: ("client-id", "client-secret", "https://example.test/callback"),
    )
    monkeypatch.setattr(workspace_api, "rate_limit", Mock())

    response = workspace_api.start_oauth("google", SimpleNamespace())

    assert "; secure" in response.headers["set-cookie"].lower()


@pytest.mark.parametrize("environment", ["test", "staging", "production"])
def test_missing_smtp_never_logs_otp_outside_development(monkeypatch, caplog, environment):
    monkeypatch.setattr(
        security,
        "settings",
        replace(
            settings,
            environment=environment,
            smtp_host="",
            smtp_username="",
            smtp_password="",
            smtp_from_email="",
        ),
    )

    with pytest.raises(HTTPException) as error:
        security.send_otp_email("recipient@example.test", "123456", "verify email")

    assert error.value.status_code == 503
    assert "123456" not in caplog.text


def test_missing_smtp_logs_otp_only_in_explicit_development(monkeypatch, caplog):
    monkeypatch.setattr(
        security,
        "settings",
        replace(
            settings,
            environment="development",
            smtp_host="",
            smtp_username="",
            smtp_password="",
            smtp_from_email="",
        ),
    )

    security.send_otp_email("recipient@example.test", "123456", "verify email")

    assert "123456" in caplog.text
