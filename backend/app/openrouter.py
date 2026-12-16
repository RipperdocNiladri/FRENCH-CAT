"""OpenRouter chat-completions client and safe provider error mapping."""

from dataclasses import dataclass
import time
from typing import Any

import httpx

OPENROUTER_CHAT_URL = "https://openrouter.ai/api/v1/chat/completions"


@dataclass(frozen=True)
class OpenRouterResult:
    content: str
    model: str
    input_tokens: int | None
    output_tokens: int | None
    total_tokens: int | None
    provider_status: int
    latency_ms: float


class OpenRouterError(Exception):
    def __init__(
        self,
        code: str,
        message: str,
        http_status: int,
        provider_status: int | None = None,
        latency_ms: float = 0.0,
    ):
        super().__init__(message)
        self.code = code
        self.message = message
        self.http_status = http_status
        self.provider_status = provider_status
        self.latency_ms = latency_ms


def _error_fields(payload: Any) -> tuple[str, str]:
    if not isinstance(payload, dict):
        return "", ""
    error = payload.get("error", payload)
    if not isinstance(error, dict):
        return "", str(error)[:500].lower()
    code = error.get("code") or error.get("type") or ""
    message = error.get("message") or ""
    return str(code).lower()[:120], str(message).lower()[:500]


def _map_error(status: int, payload: Any, latency_ms: float = 0.0) -> OpenRouterError:
    code, message = _error_fields(payload)
    details = f"{code} {message}"
    if status == 401 or code in {"401", "invalid_api_key", "authentication_error"} or any(
        term in details for term in ("invalid api key", "invalid key", "authentication")
    ):
        return OpenRouterError("invalid_api_key", "OpenRouter rejected the API key. Check OPENROUTER_API_KEY.", 502, status, latency_ms)
    if status == 402 or code in {"402", "insufficient_quota", "payment_required"} or any(
        term in details for term in ("insufficient credit", "credits", "payment required")
    ):
        return OpenRouterError("insufficient_credits", "OpenRouter has insufficient credits for this request.", 402, status, latency_ms)
    if status == 429 or code in {"429", "rate_limit_exceeded"} or "rate limit" in details:
        return OpenRouterError("rate_limited", "OpenRouter rate limit reached. Please retry shortly.", 429, status, latency_ms)
    if status == 404 or code == "404" or any(
        term in details for term in ("model not found", "no endpoints found", "unknown model")
    ):
        return OpenRouterError("model_unavailable", "The configured OpenRouter model is unavailable.", 502, status, latency_ms)
    return OpenRouterError("provider_error", "OpenRouter could not complete the request.", 502, status, latency_ms)


def _token_count(value: Any) -> int | None:
    return value if type(value) is int and value >= 0 else None


async def chat_completion(
    messages: list[dict[str, str]],
    *,
    api_key: str,
    model: str,
    site_url: str,
    site_name: str,
    timeout: float,
    temperature: float,
    max_output_tokens: int,
    transport: httpx.AsyncBaseTransport | None = None,
) -> OpenRouterResult:
    if not api_key.strip():
        raise OpenRouterError(
            "missing_api_key",
            "AI assistant is not configured. Set OPENROUTER_API_KEY in the backend environment.",
            503,
        )

    headers = {
        "Authorization": f"Bearer {api_key}",
        "HTTP-Referer": site_url,
        "X-Title": site_name,
        "Content-Type": "application/json",
    }
    request_body = {
        "model": model,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_output_tokens,
    }
    started = time.perf_counter()
    try:
        async with httpx.AsyncClient(timeout=timeout, transport=transport) as client:
            response = await client.post(OPENROUTER_CHAT_URL, headers=headers, json=request_body)
    except httpx.TimeoutException:
        elapsed = round((time.perf_counter() - started) * 1000, 3)
        raise OpenRouterError("provider_timeout", "OpenRouter timed out. Please try again.", 504, latency_ms=elapsed) from None
    except httpx.RequestError:
        elapsed = round((time.perf_counter() - started) * 1000, 3)
        raise OpenRouterError("provider_unavailable", "Could not connect to OpenRouter. Please try again.", 502, latency_ms=elapsed) from None

    latency_ms = round((time.perf_counter() - started) * 1000, 3)
    try:
        payload = response.json()
    except ValueError:
        raise OpenRouterError("malformed_response", "OpenRouter returned an invalid response.", 502, response.status_code, latency_ms) from None

    if response.status_code < 200 or response.status_code >= 300:
        raise _map_error(response.status_code, payload, latency_ms)
    if not isinstance(payload, dict):
        raise OpenRouterError("malformed_response", "OpenRouter returned an invalid response.", 502, response.status_code, latency_ms)
    if payload.get("error") is not None:
        raise _map_error(response.status_code, payload, latency_ms)

    choices = payload.get("choices")
    if not isinstance(choices, list) or not choices or not isinstance(choices[0], dict):
        raise OpenRouterError("malformed_response", "OpenRouter returned an invalid response.", 502, response.status_code, latency_ms)
    message = choices[0].get("message")
    content = message.get("content") if isinstance(message, dict) else None
    if not isinstance(content, str):
        raise OpenRouterError("malformed_response", "OpenRouter returned an invalid response.", 502, response.status_code, latency_ms)
    if not content.strip():
        raise OpenRouterError("empty_response", "OpenRouter returned an empty response. Please try again.", 502, response.status_code, latency_ms)

    usage = payload.get("usage")
    if not isinstance(usage, dict):
        usage = {}
    returned_model = payload.get("model")
    return OpenRouterResult(
        content=content,
        model=returned_model if isinstance(returned_model, str) and returned_model else model,
        input_tokens=_token_count(usage.get("prompt_tokens")),
        output_tokens=_token_count(usage.get("completion_tokens")),
        total_tokens=_token_count(usage.get("total_tokens")),
        provider_status=response.status_code,
        latency_ms=latency_ms,
    )
