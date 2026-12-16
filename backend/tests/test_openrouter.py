"""OpenRouter client tests using only mocked HTTP responses."""

import asyncio

import httpx
import pytest

from app.openrouter import OpenRouterError, chat_completion


def _arguments(**overrides):
    values = {
        "messages": [
            {"role": "system", "content": "System prompt"},
            {"role": "user", "content": "Test message"},
        ],
        "api_key": "test-key-not-real",
        "model": "openai/gpt-4o",
        "site_url": "https://frenchcat.example",
        "site_name": "FRENCH CAT",
        "timeout": 1.0,
        "temperature": 0.3,
        "max_output_tokens": 777,
    }
    return {**values, **overrides}


def _response_handler(status_code=200, json_body=None, content=None):
    async def handler(request: httpx.Request) -> httpx.Response:
        if json_body is not None:
            return httpx.Response(status_code, json=json_body)
        return httpx.Response(status_code, content=content or b"")

    return httpx.MockTransport(handler)


def test_openrouter_request_headers_body_and_actual_usage():
    async def handler(request: httpx.Request) -> httpx.Response:
        assert str(request.url) == "https://openrouter.ai/api/v1/chat/completions"
        assert request.headers["Authorization"] == "Bearer test-key-not-real"
        assert request.headers["HTTP-Referer"] == "https://frenchcat.example"
        assert request.headers["X-Title"] == "FRENCH CAT"
        body = __import__("json").loads(request.content)
        assert body["model"] == "openai/gpt-4o"
        assert body["temperature"] == 0.3
        assert body["max_tokens"] == 777
        assert [message["role"] for message in body["messages"]] == ["system", "user"]
        return httpx.Response(
            200,
            json={
                "model": "openai/gpt-4o",
                "choices": [{"message": {"content": "Real mocked answer"}}],
                "usage": {"prompt_tokens": 19, "completion_tokens": 8, "total_tokens": 27},
            },
        )

    result = asyncio.run(chat_completion(**_arguments(), transport=httpx.MockTransport(handler)))
    assert result.content == "Real mocked answer"
    assert result.model == "openai/gpt-4o"
    assert (result.input_tokens, result.output_tokens, result.total_tokens) == (19, 8, 27)
    assert result.provider_status == 200


def test_missing_api_key_is_clear_and_does_not_send_request():
    async def handler(_request: httpx.Request) -> httpx.Response:
        pytest.fail("No network request should be made without an API key.")

    with pytest.raises(OpenRouterError) as error:
        asyncio.run(
            chat_completion(
                **_arguments(api_key=" "),
                transport=httpx.MockTransport(handler),
            )
        )
    assert error.value.code == "missing_api_key"
    assert error.value.http_status == 503
    assert "OPENROUTER_API_KEY" in error.value.message


@pytest.mark.parametrize(
    ("status", "error", "expected_code", "expected_http_status"),
    [
        (401, {"message": "Invalid API key"}, "invalid_api_key", 502),
        (402, {"message": "Insufficient credits"}, "insufficient_credits", 402),
        (429, {"message": "Rate limit exceeded"}, "rate_limited", 429),
        (404, {"message": "Model not found"}, "model_unavailable", 502),
        (400, {"message": "No endpoints found for model"}, "model_unavailable", 502),
    ],
)
def test_maps_openrouter_http_errors(status, error, expected_code, expected_http_status):
    with pytest.raises(OpenRouterError) as caught:
        asyncio.run(
            chat_completion(
                **_arguments(),
                transport=_response_handler(status, {"error": error}),
            )
        )
    assert caught.value.code == expected_code
    assert caught.value.http_status == expected_http_status
    assert caught.value.provider_status == status


def test_handles_error_object_in_success_status():
    with pytest.raises(OpenRouterError) as caught:
        asyncio.run(
            chat_completion(
                **_arguments(),
                transport=_response_handler(200, {"error": {"code": 402, "message": "Insufficient credits"}}),
            )
        )
    assert caught.value.code == "insufficient_credits"
    assert caught.value.http_status == 402


def test_empty_provider_content_is_an_error():
    with pytest.raises(OpenRouterError) as caught:
        asyncio.run(
            chat_completion(
                **_arguments(),
                transport=_response_handler(200, {"choices": [{"message": {"content": "  "}}]}),
            )
        )
    assert caught.value.code == "empty_response"


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"choices": []},
        {"choices": [{"message": {"content": ["not", "text"]}}]},
    ],
)
def test_malformed_provider_shape_is_an_error(body):
    with pytest.raises(OpenRouterError) as caught:
        asyncio.run(
            chat_completion(**_arguments(), transport=_response_handler(200, body))
        )
    assert caught.value.code == "malformed_response"


def test_malformed_json_is_an_error():
    with pytest.raises(OpenRouterError) as caught:
        asyncio.run(
            chat_completion(
                **_arguments(),
                transport=_response_handler(200, content=b"not-json"),
            )
        )
    assert caught.value.code == "malformed_response"


def test_provider_timeout_is_mapped_without_leaking_details():
    async def handler(_request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("private connection details")

    with pytest.raises(OpenRouterError) as caught:
        asyncio.run(
            chat_completion(**_arguments(), transport=httpx.MockTransport(handler))
        )
    assert caught.value.code == "provider_timeout"
    assert caught.value.http_status == 504
    assert "private connection details" not in caught.value.message


def test_missing_provider_usage_is_not_invented():
    result = asyncio.run(
        chat_completion(
            **_arguments(),
            transport=_response_handler(200, {"choices": [{"message": {"content": "answer"}}]}),
        )
    )
    assert result.input_tokens is None
    assert result.output_tokens is None
    assert result.total_tokens is None
