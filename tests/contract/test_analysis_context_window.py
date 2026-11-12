"""The analysis adapter, rather than the visitor's provider, selects the default."""

import json

import pytest

from reponpc.config.environment import EnvironmentValidationError, load_environment
from reponpc.main import (
    _analysis_chat_capabilities,
    _chat_provider_from_connection,
    _contribution_chat_capabilities,
)
from reponpc.providers.http_transport import ProviderHttpResponse, UrllibProviderHttpTransport
from tests.contract.test_environment import deployment_environment


@pytest.mark.parametrize(
    "provider,expected", [("openai_compatible", 120000), ("ollama", 24576), ("vllm", 24576)]
)
@pytest.mark.parametrize("override", [None, 65536, 1048576, 1])
def test_analysis_window_follows_selected_adapter_and_explicit_override(
    tmp_path, provider, expected, override
):
    values = deployment_environment(
        REPONPC_CHAT_PROVIDER="ollama", REPONPC_CHAT_MAX_CONTEXT_TOKENS="24576"
    )
    if override is not None:
        values["REPONPC_ANALYSIS_MAX_CONTEXT_TOKENS"] = str(override)
    settings = load_environment(values, secret_roots=(tmp_path,))
    caps = _analysis_chat_capabilities(settings, provider)
    assert settings.analysis_max_context_tokens == override
    assert caps.max_context_tokens == (override if override is not None else expected)
    assert caps.max_output_tokens == min(16384, caps.max_context_tokens)
    assert settings.chat_max_context_tokens == 24576
    assert _contribution_chat_capabilities(settings).max_context_tokens == 24576


@pytest.mark.parametrize("value", ["0", "-1", "1048577", "1.5", "True", "abc"])
def test_analysis_window_rejects_invalid_or_out_of_range_values(tmp_path, value):
    with pytest.raises(EnvironmentValidationError) as error:
        load_environment(
            deployment_environment(REPONPC_ANALYSIS_MAX_CONTEXT_TOKENS=value),
            secret_roots=(tmp_path,),
        )
    assert any(issue.name == "REPONPC_ANALYSIS_MAX_CONTEXT_TOKENS" for issue in error.value.issues)


@pytest.mark.parametrize(
    "configured,native,expected", [(65536, 24576, 24576), (20000, 65536, 20000)]
)
def test_ollama_analysis_uses_minimum_of_override_and_verified_native_window(
    tmp_path, monkeypatch, configured, native, expected
):
    settings = load_environment(
        deployment_environment(REPONPC_ANALYSIS_MAX_CONTEXT_TOKENS=str(configured)),
        secret_roots=(tmp_path,),
    )
    requests = []

    def request(_transport, method, url, **kwargs):
        assert method == "POST" and url.endswith("/api/show")
        requests.append(json.loads(kwargs["body"]))
        return ProviderHttpResponse(
            200,
            {},
            json.dumps(
                {
                    "model_info": {
                        "general.architecture": "fixture",
                        "fixture.context_length": native,
                    }
                }
            ).encode(),
        )

    monkeypatch.setattr(UrllibProviderHttpTransport, "request", request)
    adapter = _chat_provider_from_connection(
        settings,
        "ollama",
        "fixture",
        "http://127.0.0.1:11434",
        None,
        capabilities=_analysis_chat_capabilities(settings, "ollama"),
    )
    assert requests == [{"model": "fixture"}]
    assert adapter.capabilities().max_context_tokens == expected
