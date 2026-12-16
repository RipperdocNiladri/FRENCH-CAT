"""Public, cached cybersecurity news feeds."""

import asyncio
from collections import Counter
from dataclasses import dataclass
from datetime import date, datetime, timezone
import ipaddress
import json
import logging
import re
import time
from typing import Any, Literal
from urllib.parse import urlsplit

import httpx
from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/news", tags=["news"])

SECURITYTABS_URL = "https://www.securitytabs.com/api/v1/articles"
RESILIENCE_URL = "https://news.resiliencesecurities.com/api/v1/news"
CISA_KEV_URL = "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json"
CISA_CATALOG_URL = "https://www.cisa.gov/known-exploited-vulnerabilities-catalog"

_REQUEST_TIMEOUT = 8.0
_ARTICLES_TTL = 300
_KEV_TTL = 3600
_MAX_ARTICLE_RESPONSE_BYTES = 1_000_000
_MAX_KEV_RESPONSE_BYTES = 5_000_000
_CVE_RE = re.compile(r"^CVE-\d{4}-\d{4,}$", re.IGNORECASE)
_SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,63}$")
_CACHE: dict[str, "_CacheEntry"] = {}
_LOCKS: dict[tuple[int, str], asyncio.Lock] = {}
_REQUESTS: dict[str, list[float]] = {}
_REFRESH_REQUESTS: dict[str, list[float]] = {}


class NewsArticle(BaseModel):
    id: str
    title: str
    description: str | None = None
    publisher: str
    url: str
    published_at: str | None = None
    categories: list[str] = Field(default_factory=list)
    topics: list[str] = Field(default_factory=list)
    cve_ids: list[str] = Field(default_factory=list)
    provider: Literal["securitytabs", "resilience", "cisa"]
    providers: list[Literal["securitytabs", "resilience", "cisa"]] = Field(default_factory=list)
    is_kev: bool = False


class KevItem(BaseModel):
    cve_id: str
    vendor: str
    product: str
    name: str
    description: str
    date_added: str
    due_date: str | None = None
    ransomware_use: str | None = None
    url: str = CISA_CATALOG_URL


class ProviderStatus(BaseModel):
    id: Literal["securitytabs", "resilience", "cisa"]
    label: str
    status: Literal[
        "ok",
        "cached",
        "stale",
        "unavailable",
        "rate_limited",
        "invalid_response",
        "not_requested",
        "search_not_supported",
    ]
    updated_at: str | None = None
    message: str | None = None
    retry_after: int | None = None


class NewsResponse(BaseModel):
    articles: list[NewsArticle]
    kev: list[KevItem]
    categories: list[str]
    trending_topics: list[str]
    providers: list[ProviderStatus]
    total: int
    has_more: bool
    next_security_cursor: str | None = None
    next_resilience_offset: int | None = None
    next_kev_offset: int | None = None
    security_done: bool = False
    resilience_done: bool = False
    last_updated_at: str | None = None
    attribution: str


@dataclass
class _CacheEntry:
    payload: Any
    fetched_at: datetime
    expires_at: float
    stale_until: float


class _ProviderError(Exception):
    def __init__(self, status: str, retry_after: int | None = None):
        self.status = status
        self.retry_after = retry_after
        super().__init__(status)


def _clean_text(value: Any, limit: int = 500) -> str:
    if not isinstance(value, str):
        return ""
    return " ".join(value.split())[:limit]


def _safe_https_url(value: Any) -> str | None:
    if not isinstance(value, str) or len(value) > 2048:
        return None
    try:
        parsed = urlsplit(value.strip())
        host = parsed.hostname
        if parsed.scheme.lower() != "https" or not host or parsed.username or parsed.password:
            return None
        if host.lower() in {"localhost", "localhost.localdomain"} or host.lower().endswith(".local"):
            return None
        try:
            address = ipaddress.ip_address(host)
        except ValueError:
            address = None
        if address and (address.is_private or address.is_loopback or address.is_link_local):
            return None
        return parsed.geturl()
    except ValueError:
        return None


def _safe_categories(values: Any) -> list[str]:
    if not isinstance(values, list):
        return []
    categories = set()
    for value in values:
        if not isinstance(value, str):
            continue
        slug = re.sub(r"[^a-z0-9-]+", "-", value.strip().lower()).strip("-")
        if _SLUG_RE.fullmatch(slug):
            categories.add(slug)
    return sorted(categories)


def _safe_cves(values: Any) -> list[str]:
    if not isinstance(values, list):
        return []
    return sorted(
        {
            value.upper()
            for value in values
            if isinstance(value, str) and _CVE_RE.fullmatch(value.upper())
        }
    )


def _parse_timestamp(value: Any) -> str | None:
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        parsed = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        return parsed.astimezone(timezone.utc).isoformat()
    except ValueError:
        try:
            return date.fromisoformat(value.strip()).isoformat()
        except ValueError:
            return None


def _parse_date(value: str | None) -> date | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).date()
    except ValueError:
        try:
            return date.fromisoformat(value[:10])
        except ValueError:
            return None


def _normalize_securitytabs(payload: Any) -> dict[str, Any]:
    if not isinstance(payload, dict) or not isinstance(payload.get("data"), list):
        raise _ProviderError("invalid_response")
    pagination = payload.get("pagination")
    if not isinstance(pagination, dict):
        raise _ProviderError("invalid_response")
    items: list[dict[str, Any]] = []
    topics: Counter[str] = Counter()
    categories: set[str] = set()
    for row in payload["data"]:
        if not isinstance(row, dict) or row.get("kind") != "article":
            continue
        title = _clean_text(row.get("title"), 300)
        url = _safe_https_url(row.get("url"))
        source = row.get("source")
        publisher = _clean_text(source.get("name"), 120) if isinstance(source, dict) else ""
        if not title or not url or not publisher:
            continue
        item_categories = _safe_categories(row.get("categories"))
        categories.update(item_categories)
        topics.update(item_categories)
        items.append(
            {
                "id": f"securitytabs:{_clean_text(row.get('id'), 120) or url}",
                "title": title,
                "description": None,
                "publisher": publisher,
                "url": url,
                "published_at": _parse_timestamp(row.get("publishedAt")),
                "categories": item_categories,
                "topics": item_categories,
                "cve_ids": _safe_cves(row.get("cveIds")),
                "provider": "securitytabs",
                "is_kev": False,
            }
        )
    next_cursor = pagination.get("nextCursor")
    if next_cursor is not None and not isinstance(next_cursor, str):
        raise _ProviderError("invalid_response")
    total = payload.get("total")
    return {
        "items": items,
        "categories": sorted(categories),
        "topics": topics,
        "total": total if isinstance(total, int) and total >= 0 else len(items),
        "next_cursor": next_cursor,
    }


def _normalize_resilience(payload: Any) -> dict[str, Any]:
    if not isinstance(payload, dict) or not isinstance(payload.get("items"), list):
        raise _ProviderError("invalid_response")
    items: list[dict[str, Any]] = []
    topics: Counter[str] = Counter()
    categories: set[str] = set()
    for row in payload["items"]:
        if not isinstance(row, dict):
            continue
        title = _clean_text(row.get("title"), 300)
        url = _safe_https_url(row.get("url"))
        source = row.get("source")
        publisher = _clean_text(source.get("name"), 120) if isinstance(source, dict) else ""
        if not title or not url or not publisher:
            continue
        category = _safe_categories([row.get("category")])
        item_topics = _safe_categories(row.get("tags"))
        categories.update(category)
        topics.update(item_topics)
        items.append(
            {
                "id": f"resilience:{_clean_text(row.get('id'), 120) or url}",
                "title": title,
                "description": _clean_text(row.get("summary"), 360) or None,
                "publisher": publisher,
                "url": url,
                "published_at": _parse_timestamp(row.get("published")),
                "categories": category,
                "topics": item_topics,
                "cve_ids": _safe_cves(row.get("cves")),
                "provider": "resilience",
                "is_kev": False,
            }
        )
    next_offset = payload.get("nextOffset")
    if next_offset is not None and (
        not isinstance(next_offset, int) or next_offset < 0
    ):
        raise _ProviderError("invalid_response")
    total = payload.get("total")
    return {
        "items": items,
        "categories": sorted(categories),
        "topics": topics,
        "total": total if isinstance(total, int) and total >= 0 else len(items),
        "next_offset": next_offset,
    }


def _normalize_kev(payload: Any) -> list[dict[str, Any]]:
    if not isinstance(payload, dict) or not isinstance(payload.get("vulnerabilities"), list):
        raise _ProviderError("invalid_response")
    items: list[dict[str, Any]] = []
    for row in payload["vulnerabilities"]:
        if not isinstance(row, dict):
            continue
        cve_id = row.get("cveID")
        date_added = _parse_timestamp(row.get("dateAdded"))
        name = _clean_text(row.get("vulnerabilityName"), 300)
        if not isinstance(cve_id, str) or not _CVE_RE.fullmatch(cve_id.upper()) or not name or not date_added:
            continue
        items.append(
            {
                "cve_id": cve_id.upper(),
                "vendor": _clean_text(row.get("vendorProject"), 120) or "Unknown vendor",
                "product": _clean_text(row.get("product"), 160) or "Unknown product",
                "name": name,
                "description": _clean_text(row.get("shortDescription"), 600),
                "date_added": date_added[:10],
                "due_date": _parse_timestamp(row.get("dueDate")),
                "ransomware_use": _clean_text(row.get("knownRansomwareCampaignUse"), 40) or None,
                "url": CISA_CATALOG_URL,
            }
        )
    items.sort(key=lambda item: item["date_added"], reverse=True)
    return items


def _retry_after(value: str | None) -> int | None:
    if not value:
        return None
    try:
        return max(1, min(int(value), 300))
    except ValueError:
        return None


async def _request_json(
    url: str,
    params: dict[str, str | int],
    max_bytes: int,
) -> Any:
    headers = {"User-Agent": "Doomsnight-Cyber-News/1.0"}
    async with httpx.AsyncClient(
        timeout=httpx.Timeout(_REQUEST_TIMEOUT),
        follow_redirects=False,
        headers=headers,
    ) as client:
        for attempt in range(2):
            try:
                async with client.stream("GET", url, params=params) as response:
                    if response.status_code == 429:
                        raise _ProviderError("rate_limited", _retry_after(response.headers.get("Retry-After")))
                    if response.status_code in {500, 502, 503, 504} and attempt == 0:
                        await asyncio.sleep(0.25)
                        continue
                    if response.status_code != 200:
                        raise _ProviderError("unavailable")
                    content_type = response.headers.get("Content-Type", "").lower()
                    if "json" not in content_type:
                        raise _ProviderError("invalid_response")
                    chunks: list[bytes] = []
                    size = 0
                    async for chunk in response.aiter_bytes():
                        size += len(chunk)
                        if size > max_bytes:
                            raise _ProviderError("invalid_response")
                        chunks.append(chunk)
                    try:
                        return json.loads(b"".join(chunks))
                    except (UnicodeDecodeError, json.JSONDecodeError) as error:
                        raise _ProviderError("invalid_response") from error
            except _ProviderError:
                raise
            except (httpx.TimeoutException, httpx.NetworkError) as error:
                if attempt == 0:
                    await asyncio.sleep(0.25)
                    continue
                raise _ProviderError("unavailable") from error
    raise _ProviderError("unavailable")


def _status_message(status: str) -> str | None:
    return {
        "unavailable": "This provider is temporarily unavailable.",
        "rate_limited": "This provider is rate limiting requests. Try again later.",
        "invalid_response": "This provider returned an invalid response.",
        "search_not_supported": "Text search is not documented for this provider.",
    }.get(status)


async def _get_cached(
    key: str,
    ttl: int,
    loader,
    force_refresh: bool,
) -> tuple[Any | None, ProviderStatus]:
    now = time.monotonic()
    entry = _CACHE.get(key)
    if entry and entry.expires_at > now and not force_refresh:
        return entry.payload, ProviderStatus(
            id=key.split(":", 1)[0], label="", status="cached",
            updated_at=entry.fetched_at.isoformat(),
        )

    loop_key = (id(asyncio.get_running_loop()), key)
    lock = _LOCKS.setdefault(loop_key, asyncio.Lock())
    async with lock:
        now = time.monotonic()
        entry = _CACHE.get(key)
        if entry and entry.expires_at > now and not force_refresh:
            return entry.payload, ProviderStatus(
                id=key.split(":", 1)[0], label="", status="cached",
                updated_at=entry.fetched_at.isoformat(),
            )
        try:
            payload = await loader()
        except _ProviderError as error:
            logger.warning("News provider %s failed with %s.", key.split(":", 1)[0], error.status)
            if entry and entry.stale_until > now:
                return entry.payload, ProviderStatus(
                    id=key.split(":", 1)[0],
                    label="",
                    status="stale",
                    updated_at=entry.fetched_at.isoformat(),
                    message=_status_message(error.status),
                    retry_after=error.retry_after,
                )
            return None, ProviderStatus(
                id=key.split(":", 1)[0],
                label="",
                status=error.status,
                message=_status_message(error.status),
                retry_after=error.retry_after,
            )
        fetched_at = datetime.now(timezone.utc)
        _CACHE[key] = _CacheEntry(
            payload=payload,
            fetched_at=fetched_at,
            expires_at=now + ttl,
            stale_until=now + ttl + 3600,
        )
        return payload, ProviderStatus(
            id=key.split(":", 1)[0], label="", status="ok",
            updated_at=fetched_at.isoformat(),
        )


def _not_requested(provider: Literal["securitytabs", "resilience", "cisa"], message: str | None = None) -> ProviderStatus:
    labels = {"securitytabs": "SecurityTabs", "resilience": "Resilience Intel", "cisa": "CISA KEV"}
    return ProviderStatus(
        id=provider,
        label=labels[provider],
        status="not_requested",
        message=message,
    )


def _label_status(status: ProviderStatus) -> ProviderStatus:
    labels = {"securitytabs": "SecurityTabs", "resilience": "Resilience Intel", "cisa": "CISA KEV"}
    status.label = labels[status.id]
    return status


def _rate_limit(request: Request, refresh: bool) -> None:
    address = request.client.host if request.client else "unknown"
    now = time.monotonic()
    recent = [item for item in _REQUESTS.get(address, []) if now - item < 60]
    if len(recent) >= 30:
        raise HTTPException(status_code=429, detail="News requests are temporarily rate limited.")
    recent.append(now)
    _REQUESTS[address] = recent
    if refresh:
        refresh_recent = [item for item in _REFRESH_REQUESTS.get(address, []) if now - item < 60]
        if len(refresh_recent) >= 3:
            raise HTTPException(status_code=429, detail="Please wait before refreshing news again.")
        refresh_recent.append(now)
        _REFRESH_REQUESTS[address] = refresh_recent


def _matches_dates(article: dict[str, Any], since: date | None, until: date | None) -> bool:
    published = _parse_date(article.get("published_at"))
    if since and (published is None or published < since):
        return False
    if until and (published is None or published > until):
        return False
    return True


def _matches_search(value: str, query: str | None) -> bool:
    return not query or query.casefold() in value.casefold()


def _deduplicate(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    unique: dict[str, dict[str, Any]] = {}
    for item in items:
        url_key = item["url"].rstrip("/").casefold()
        title_key = _clean_text(item["title"], 300).casefold()
        key = item["id"] if item["provider"] == "cisa" else (url_key or title_key)
        if key in unique:
            existing = unique[key]
            if item["provider"] not in existing["providers"]:
                existing["providers"].append(item["provider"])
            if item["description"] and not existing["description"]:
                existing["description"] = item["description"]
            existing["topics"] = sorted(set(existing["topics"]) | set(item["topics"]))
            existing["categories"] = sorted(set(existing["categories"]) | set(item["categories"]))
        else:
            unique[key] = {**item, "providers": [item["provider"]]}
    unique_items = list(unique.values())
    unique_items.sort(
        key=lambda item: item["published_at"] or "",
        reverse=True,
    )
    return unique_items


def _kev_as_article(item: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": f"cisa:{item['cve_id']}",
        "title": item["name"],
        "description": item["description"],
        "publisher": "CISA",
        "url": item["url"],
        "published_at": item["date_added"],
        "categories": ["exploited-cves"],
        "topics": ["exploited-cves"],
        "cve_ids": [item["cve_id"]],
        "provider": "cisa",
        "providers": ["cisa"],
        "is_kev": True,
    }


@router.get("", response_model=NewsResponse)
async def get_news(
    request: Request,
    q: str | None = Query(default=None, max_length=200),
    category: str | None = Query(default=None, max_length=64, pattern=r"^[a-z0-9][a-z0-9-]*$"),
    source: Literal["all", "securitytabs", "resilience", "cisa"] = "all",
    since: date | None = None,
    until: date | None = None,
    limit: int = Query(default=20, ge=5, le=40),
    security_cursor: str | None = Query(default=None, max_length=500),
    resilience_offset: int = Query(default=0, ge=0, le=5000),
    kev_offset: int = Query(default=0, ge=0, le=5000),
    security_done: bool = False,
    resilience_done: bool = False,
    refresh: bool = False,
) -> NewsResponse:
    """Aggregate and normalize public news feeds without fetching user-supplied URLs."""
    _rate_limit(request, refresh)
    query = _clean_text(q, 200) or None
    if since and until and since > until:
        raise HTTPException(status_code=422, detail="'since' must be on or before 'until'.")

    articles: list[dict[str, Any]] = []
    topic_counts: Counter[str] = Counter()
    available_categories: set[str] = set()
    providers: list[ProviderStatus] = []
    totals: list[int] = []
    next_security_cursor: str | None = None
    next_resilience_offset: int | None = None
    next_kev_offset: int | None = None

    only_kev = source == "cisa" or category == "exploited-cves"
    request_securitytabs = not security_done and not only_kev and source in {"all", "securitytabs"}
    request_resilience = (
        not resilience_done
        and not only_kev
        and source in {"all", "resilience"}
        and query is None
        and (category is None or category == "security")
    )
    request_cisa = source in {"all", "cisa"} or category == "exploited-cves"

    security_task = None
    resilience_task = None
    cisa_task = None
    if request_securitytabs:
        params: dict[str, str | int] = {"limit": limit}
        if security_cursor:
            params["cursor"] = security_cursor
        if query:
            params["q"] = query
        if category and category != "exploited-cves":
            params["category"] = category
        if since:
            params["from"] = since.isoformat()
        if until:
            params["to"] = until.isoformat()
        key = "securitytabs:" + json.dumps(params, sort_keys=True)

        async def load_securitytabs(request_params=params):
            return _normalize_securitytabs(
                await _request_json(SECURITYTABS_URL, request_params, _MAX_ARTICLE_RESPONSE_BYTES)
            )

        security_task = asyncio.create_task(
            _get_cached(key, _ARTICLES_TTL, load_securitytabs, refresh)
        )
    else:
        message = None
        status_name: Literal["not_requested", "search_not_supported"] = "not_requested"
        if query and source == "securitytabs":
            status_name = "search_not_supported"
            message = "Text search is not documented for this provider."
        providers.append(_not_requested("securitytabs", message))

    if request_resilience:
        params = {"limit": limit, "offset": resilience_offset, "category": category or "security"}
        key = "resilience:" + json.dumps(params, sort_keys=True)

        async def load_resilience(request_params=params):
            return _normalize_resilience(
                await _request_json(RESILIENCE_URL, request_params, _MAX_ARTICLE_RESPONSE_BYTES)
            )

        resilience_task = asyncio.create_task(
            _get_cached(key, _ARTICLES_TTL, load_resilience, refresh)
        )
    else:
        message = None
        status_name: Literal["not_requested", "search_not_supported"] = "not_requested"
        if query and source in {"all", "resilience"} and not only_kev:
            status_name = "search_not_supported"
            message = "Resilience Intel does not document text search; SecurityTabs is searched instead."
        elif category and category not in {"security", "exploited-cves"} and source in {"all", "resilience"}:
            message = "This category is not supported by the Resilience Intel category filter."
        providers.append(_not_requested("resilience", message) if status_name == "not_requested" else ProviderStatus(
            id="resilience", label="Resilience Intel", status=status_name, message=message
        ))

    kev_items: list[dict[str, Any]] = []
    if request_cisa:
        async def load_cisa():
            return _normalize_kev(
                await _request_json(CISA_KEV_URL, {}, _MAX_KEV_RESPONSE_BYTES)
            )

        cisa_task = asyncio.create_task(
            _get_cached("cisa:kev", _KEV_TTL, load_cisa, refresh)
        )
    else:
        providers.append(_not_requested("cisa"))

    tasks = [task for task in (security_task, resilience_task, cisa_task) if task]
    if tasks:
        await asyncio.gather(*tasks)

    if security_task:
        result, status = security_task.result()
        providers.append(_label_status(status))
        if result:
            articles.extend(result["items"])
            topic_counts.update(result["topics"])
            available_categories.update(result["categories"])
            totals.append(result["total"])
            next_security_cursor = result["next_cursor"]

    if resilience_task:
        result, status = resilience_task.result()
        providers.append(_label_status(status))
        if result:
            articles.extend(
                item for item in result["items"]
                if _matches_dates(item, since, until)
            )
            topic_counts.update(result["topics"])
            available_categories.update(result["categories"])
            totals.append(result["total"])
            next_resilience_offset = result["next_offset"]

    if cisa_task:
        kev_result, status = cisa_task.result()
        providers.append(_label_status(status))
        if kev_result:
            kev_items = kev_result
            if query:
                kev_items = [
                    item for item in kev_items
                    if _matches_search(
                        " ".join(
                            (
                                item["cve_id"],
                                item["vendor"],
                                item["product"],
                                item["name"],
                                item["description"],
                            )
                        ),
                        query,
                    )
                ]
            if since:
                kev_items = [
                    item for item in kev_items
                    if _parse_date(item["date_added"]) and _parse_date(item["date_added"]) >= since
                ]
            if until:
                kev_items = [
                    item for item in kev_items
                    if _parse_date(item["date_added"]) and _parse_date(item["date_added"]) <= until
                ]

    if query and source == "all" and not only_kev:
        kev_page_end = kev_offset + limit
        articles.extend(
            _kev_as_article(item)
            for item in kev_items[kev_offset:kev_page_end]
        )
        if kev_page_end < len(kev_items):
            next_kev_offset = kev_page_end
        if kev_items:
            totals.append(len(kev_items))

    if only_kev:
        totals = [len(kev_items)]
        page_end = kev_offset + limit
        articles = [_kev_as_article(item) for item in kev_items[kev_offset:page_end]]
        if page_end < len(kev_items):
            next_kev_offset = page_end
        available_categories.add("exploited-cves")

    if category and category != "exploited-cves":
        articles = [item for item in articles if category in item["categories"]]
    articles = _deduplicate(articles)
    if source == "cisa":
        articles = articles[:limit]
        next_security_cursor = None
        next_resilience_offset = None
    elif only_kev:
        articles = articles[:limit]
        next_security_cursor = None
        next_resilience_offset = None
    elif source == "resilience":
        articles = articles[:limit]
        next_security_cursor = None
    elif source == "securitytabs":
        articles = articles[:limit]
        next_resilience_offset = None
    else:
        articles = articles[: limit * 2]

    for item in kev_items:
        topic_counts["exploited-cves"] += 1
    if kev_items:
        available_categories.add("exploited-cves")

    statuses = {status.id: status for status in providers}
    for provider_id in ("securitytabs", "resilience", "cisa"):
        if provider_id not in statuses:
            providers.append(_not_requested(provider_id))
    security_status = next(status for status in providers if status.id == "securitytabs")
    resilience_status = next(status for status in providers if status.id == "resilience")
    security_exhausted = security_done or (
        request_securitytabs
        and security_status.status in {"ok", "cached", "stale"}
        and next_security_cursor is None
    )
    resilience_exhausted = resilience_done or (
        request_resilience
        and resilience_status.status in {"ok", "cached", "stale"}
        and next_resilience_offset is None
    )
    last_updated = max(
        (status.updated_at for status in providers if status.updated_at),
        default=None,
    )

    return NewsResponse(
        articles=articles,
        kev=[KevItem(**item) for item in kev_items[:8]],
        categories=sorted(available_categories),
        trending_topics=[
            name for name, _ in topic_counts.most_common(8)
        ],
        providers=providers,
        total=sum(totals),
        has_more=bool(
            (next_security_cursor and not security_exhausted)
            or (next_resilience_offset is not None and not resilience_exhausted)
            or next_kev_offset is not None
        ),
        next_security_cursor=next_security_cursor,
        next_resilience_offset=next_resilience_offset,
        next_kev_offset=next_kev_offset,
        security_done=security_exhausted,
        resilience_done=resilience_exhausted,
        last_updated_at=last_updated,
        attribution=(
            "Headlines link to their original publishers. Resilience Intel attribution is retained; "
            "CISA KEV data is CC0 1.0 and is not an endorsement by CISA or DHS."
        ),
    )
