from types import SimpleNamespace
from unittest.mock import Mock

from fastapi import HTTPException

from app import workspace_api


def _registration_database(existing_user=None):
    database = Mock()
    database.query.return_value.filter_by.return_value.first.return_value = existing_user
    return database


def _registration_body():
    return SimpleNamespace(
        email="person@example.test",
        password="StrongPassword123",
        name="Test User",
        organization="Test",
    )


def test_registration_does_not_disclose_existing_email(monkeypatch):
    monkeypatch.setattr(workspace_api, "rate_limit", Mock())
    monkeypatch.setattr(workspace_api, "_issue_code", Mock())
    existing_database = _registration_database(SimpleNamespace(id="existing-user"))
    new_database = _registration_database()

    existing_response = workspace_api.register(_registration_body(), Mock(), existing_database)
    new_response = workspace_api.register(_registration_body(), Mock(), new_database)

    assert existing_response == new_response
    assert "if delivery succeeds" in existing_response["message"]
    workspace_api._issue_code.assert_called_once()


def test_registration_email_failure_keeps_the_generic_response(monkeypatch):
    monkeypatch.setattr(workspace_api, "rate_limit", Mock())
    monkeypatch.setattr(
        workspace_api,
        "_issue_code",
        Mock(side_effect=HTTPException(status_code=503, detail="delivery failed")),
    )

    response = workspace_api.register(_registration_body(), Mock(), _registration_database())

    assert response == {
        "message": "If registration is available, verification instructions will be emailed if delivery succeeds."
    }
