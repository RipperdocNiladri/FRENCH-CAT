from fastapi import FastAPI
from fastapi.testclient import TestClient
import pytest

from app import news_api


@pytest.fixture
def client(monkeypatch):
    news_api._CACHE.clear()
    news_api._LOCKS.clear()
    news_api._REQUESTS.clear()
    news_api._REFRESH_REQUESTS.clear()

    app = FastAPI()
    app.include_router(news_api.router)
    return TestClient(app)


def _securitytabs_row(
    *,
    title="Security advisory",
    url="https://publisher.example/advisory",
    categories=None,
):
    return {
        "kind": "article",
        "id": "st-1",
        "title": title,
        "url": url,
        "publishedAt": "2026-12-16T10:00:00Z",
        "source": {"name": "Publisher"},
        "categories": categories or ["vulnerability-disclosures"],
        "cveIds": ["CVE-2026-1234"],
    }


def _resilience_row():
    return {
        "id": "ri-1",
        "title": "Ransomware incident",
        "url": "https://resilience.example/report",
        "published": "2026-12-16T09:00:00Z",
        "source": {"name": "Resilience publisher"},
        "summary": "A verified publisher summary.",
        "category": "incident",
        "tags": ["ransomware", "threat-intelligence"],
        "cves": [],
    }


def _kev_row(cve_id="CVE-2026-1111"):
    return {
        "cveID": cve_id,
        "vendorProject": "Vendor",
        "product": "Product",
        "vulnerabilityName": "Actively exploited flaw",
        "shortDescription": "Description from the official catalog.",
        "dateAdded": "2026-12-15",
        "dueDate": "2026-12-30",
        "knownRansomwareCampaignUse": "Unknown",
    }


def test_aggregates_real_sources_and_keeps_topics_and_attribution(client, monkeypatch):
    async def fake_request(url, params, _max_bytes):
        if url == news_api.SECURITYTABS_URL:
            return {
                "data": [_securitytabs_row()],
                "pagination": {"nextCursor": "next-page"},
                "total": 12,
            }
        if url == news_api.RESILIENCE_URL:
            return {"items": [_resilience_row()], "total": 7, "nextOffset": 5}
        if url == news_api.CISA_KEV_URL:
            return {"vulnerabilities": [_kev_row()]}
        raise AssertionError(f"Unexpected provider URL: {url}")

    monkeypatch.setattr(news_api, "_request_json", fake_request)
    response = client.get("/news?limit=5")

    assert response.status_code == 200
    data = response.json()
    assert {article["publisher"] for article in data["articles"]} == {
        "Publisher",
        "Resilience publisher",
    }
    assert {article["url"] for article in data["articles"]} == {
        "https://publisher.example/advisory",
        "https://resilience.example/report",
    }
    assert "ransomware" in data["trending_topics"]
    assert data["kev"][0]["cve_id"] == "CVE-2026-1111"
    assert data["total"] == 19
    assert data["has_more"] is True
    assert "not an endorsement" in data["attribution"]


def test_search_uses_securitytabs_and_does_not_query_unsupported_search_sources(
    client, monkeypatch
):
    calls = []

    async def fake_request(url, params, _max_bytes):
        calls.append((url, params))
        if url == news_api.SECURITYTABS_URL:
            assert params["q"] == "patch"
            return {
                "data": [_securitytabs_row(title="Patch available")],
                "pagination": {"nextCursor": None},
                "total": 1,
            }
        if url == news_api.CISA_KEV_URL:
            return {"vulnerabilities": []}
        raise AssertionError("Resilience text search must not be sent")

    monkeypatch.setattr(news_api, "_request_json", fake_request)
    response = client.get("/news?q=patch&limit=5")

    assert response.status_code == 200
    assert len(response.json()["articles"]) == 1
    assert [url for url, _ in calls] == [
        news_api.SECURITYTABS_URL,
        news_api.CISA_KEV_URL,
    ]
    statuses = {provider["id"]: provider["status"] for provider in response.json()["providers"]}
    assert statuses["resilience"] == "search_not_supported"


def test_search_includes_matching_cisa_vulnerabilities(client, monkeypatch):
    async def fake_request(url, params, _max_bytes):
        if url == news_api.SECURITYTABS_URL:
            return {"data": [], "pagination": {"nextCursor": None}, "total": 0}
        if url == news_api.CISA_KEV_URL:
            return {"vulnerabilities": [_kev_row()]}
        raise AssertionError(f"Unexpected provider URL: {url}")

    monkeypatch.setattr(news_api, "_request_json", fake_request)
    response = client.get("/news?q=exploited&limit=5")

    assert response.status_code == 200
    data = response.json()
    assert [article["id"] for article in data["articles"]] == ["cisa:CVE-2026-1111"]
    assert data["articles"][0]["publisher"] == "CISA"


def test_search_paginates_matching_cisa_vulnerabilities(client, monkeypatch):
    records = [
        _kev_row(f"CVE-2026-{index:04d}")
        for index in range(1, 13)
    ]

    async def fake_request(url, _params, _max_bytes):
        if url == news_api.SECURITYTABS_URL:
            return {"data": [], "pagination": {"nextCursor": None}, "total": 0}
        if url == news_api.CISA_KEV_URL:
            return {"vulnerabilities": records}
        raise AssertionError(f"Unexpected provider URL: {url}")

    monkeypatch.setattr(news_api, "_request_json", fake_request)
    first = client.get("/news?q=exploited&limit=5").json()
    second = client.get(
        "/news?q=exploited&limit=5"
        f"&kev_offset={first['next_kev_offset']}&security_done=true"
    ).json()

    first_ids = [article["id"] for article in first["articles"]]
    second_ids = [article["id"] for article in second["articles"]]
    assert len(first_ids) == len(second_ids) == 5
    assert set(first_ids).isdisjoint(second_ids)
    assert first["next_kev_offset"] == 5
    assert second["next_kev_offset"] == 10


def test_duplicate_articles_from_different_feeds_are_merged(client, monkeypatch):
    async def fake_request(url, _params, _max_bytes):
        if url == news_api.SECURITYTABS_URL:
            return {
                "data": [_securitytabs_row(url="https://publisher.example/shared")],
                "pagination": {"nextCursor": None},
                "total": 1,
            }
        if url == news_api.RESILIENCE_URL:
            article = _resilience_row()
            article["url"] = "https://publisher.example/shared"
            return {"items": [article], "total": 1, "nextOffset": None}
        if url == news_api.CISA_KEV_URL:
            return {"vulnerabilities": []}
        raise AssertionError(f"Unexpected provider URL: {url}")

    monkeypatch.setattr(news_api, "_request_json", fake_request)
    response = client.get("/news?limit=5")

    assert response.status_code == 200
    articles = response.json()["articles"]
    assert len(articles) == 1
    assert set(articles[0]["providers"]) == {"securitytabs", "resilience"}
    assert articles[0]["description"] == "A verified publisher summary."


def test_provider_failure_does_not_hide_other_provider_results(client, monkeypatch):
    async def fake_request(url, _params, _max_bytes):
        if url == news_api.SECURITYTABS_URL:
            raise news_api._ProviderError("unavailable")
        if url == news_api.RESILIENCE_URL:
            return {"items": [_resilience_row()], "total": 1, "nextOffset": None}
        if url == news_api.CISA_KEV_URL:
            return {"vulnerabilities": []}
        raise AssertionError(f"Unexpected provider URL: {url}")

    monkeypatch.setattr(news_api, "_request_json", fake_request)
    response = client.get("/news?limit=5")

    assert response.status_code == 200
    data = response.json()
    assert [article["provider"] for article in data["articles"]] == ["resilience"]
    statuses = {provider["id"]: provider["status"] for provider in data["providers"]}
    assert statuses["securitytabs"] == "unavailable"
    assert statuses["resilience"] == "ok"


def test_invalid_securitytabs_schema_is_reported_without_breaking_other_feeds(
    client, monkeypatch
):
    async def fake_request(url, _params, _max_bytes):
        if url == news_api.SECURITYTABS_URL:
            return {"data": [], "pagination": None}
        if url == news_api.RESILIENCE_URL:
            return {"items": [_resilience_row()], "total": 1, "nextOffset": None}
        if url == news_api.CISA_KEV_URL:
            return {"vulnerabilities": []}
        raise AssertionError(f"Unexpected provider URL: {url}")

    monkeypatch.setattr(news_api, "_request_json", fake_request)
    response = client.get("/news?limit=5")

    assert response.status_code == 200
    data = response.json()
    statuses = {provider["id"]: provider["status"] for provider in data["providers"]}
    assert statuses["securitytabs"] == "invalid_response"
    assert [article["provider"] for article in data["articles"]] == ["resilience"]


def test_provider_responses_are_cached_between_requests(client, monkeypatch):
    calls = []

    async def fake_request(url, _params, _max_bytes):
        calls.append(url)
        if url == news_api.SECURITYTABS_URL:
            return {
                "data": [_securitytabs_row()],
                "pagination": {"nextCursor": None},
                "total": 1,
            }
        if url == news_api.RESILIENCE_URL:
            return {"items": [_resilience_row()], "total": 1, "nextOffset": None}
        if url == news_api.CISA_KEV_URL:
            return {"vulnerabilities": []}
        raise AssertionError(f"Unexpected provider URL: {url}")

    monkeypatch.setattr(news_api, "_request_json", fake_request)
    first = client.get("/news?limit=5")
    second = client.get("/news?limit=5")

    assert first.status_code == second.status_code == 200
    assert calls.count(news_api.SECURITYTABS_URL) == 1
    assert calls.count(news_api.RESILIENCE_URL) == 1
    assert calls.count(news_api.CISA_KEV_URL) == 1
    assert {provider["status"] for provider in second.json()["providers"]} == {"cached"}


def test_cisa_pagination_does_not_repeat_exploited_vulnerabilities(client, monkeypatch):
    calls = []
    records = [_kev_row(f"CVE-2026-{index:04d}") for index in range(1, 13)]

    async def fake_request(url, _params, _max_bytes):
        calls.append(url)
        if url == news_api.CISA_KEV_URL:
            return {"vulnerabilities": records}
        raise AssertionError(f"Unexpected provider URL: {url}")

    monkeypatch.setattr(news_api, "_request_json", fake_request)
    first = client.get("/news?source=cisa&limit=5").json()
    second = client.get(
        f"/news?source=cisa&limit=5&kev_offset={first['next_kev_offset']}"
    ).json()

    first_ids = [article["id"] for article in first["articles"]]
    second_ids = [article["id"] for article in second["articles"]]
    assert len(first_ids) == 5
    assert len(second_ids) == 5
    assert set(first_ids).isdisjoint(second_ids)
    assert first["has_more"] is True
    assert second["next_kev_offset"] == 10
    assert calls == [news_api.CISA_KEV_URL]


def test_malformed_provider_data_and_unsafe_article_urls_are_not_rendered(
    client, monkeypatch
):
    async def fake_request(url, _params, _max_bytes):
        if url == news_api.SECURITYTABS_URL:
            return {"data": [_securitytabs_row(url="javascript:alert(1)")], "pagination": {}}
        if url == news_api.RESILIENCE_URL:
            return {"unexpected": "shape"}
        if url == news_api.CISA_KEV_URL:
            return {"vulnerabilities": [_kev_row("not-a-cve")]}
        raise AssertionError(f"Unexpected provider URL: {url}")

    monkeypatch.setattr(news_api, "_request_json", fake_request)
    response = client.get("/news?limit=5")

    assert response.status_code == 200
    data = response.json()
    assert data["articles"] == []
    statuses = {provider["id"]: provider["status"] for provider in data["providers"]}
    assert statuses["securitytabs"] == "ok"
    assert statuses["resilience"] == "invalid_response"
    assert data["kev"] == []


def test_public_article_url_validation_rejects_non_https_and_local_targets():
    assert news_api._safe_https_url("http://publisher.example/story") is None
    assert news_api._safe_https_url("javascript:alert(1)") is None
    assert news_api._safe_https_url("https://127.0.0.1/admin") is None
    assert news_api._safe_https_url("https://publisher.example/story") == (
        "https://publisher.example/story"
    )
