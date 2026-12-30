"""Provider-agnostic LangChain LLM layer: OpenAI GPT-4o-mini -> Local Ollama (Llama 3) -> Rule-Based."""

import asyncio
import logging
import httpx
from langchain_core.messages import HumanMessage, SystemMessage
from app.config import get_settings

logger = logging.getLogger(__name__)


async def _is_ollama_model_ready(base_url: str, model_name: str) -> bool:
    try:
        async with httpx.AsyncClient(timeout=1.0) as client:
            resp = await client.get(f"{base_url.rstrip('/')}/api/tags")
            if resp.status_code != 200:
                return False
            models = [m.get("name", "") for m in resp.json().get("models", [])]
            return any(m == model_name or m.startswith(f"{model_name}:") for m in models)
    except Exception:
        return False


def get_active_llm_mode() -> str:
    """Return the configured/available LLM mode string for health & UI display."""
    settings = get_settings()
    if settings.llm_provider == "rule_based":
        return "rule_based"
    if settings.openai_api_key and settings.llm_provider in ("auto", "openai"):
        return f"openai:{settings.openai_model}"
    if settings.llm_provider in ("auto", "ollama"):
        return f"ollama:{settings.ollama_model} (auto-fallback: rule_based)"
    return "rule_based"


async def generate_text_with_fallback(
    system_prompt: str,
    user_prompt: str,
    fallback_text: str,
) -> tuple[str, str]:
    """
    Invoke LangChain ChatOpenAI or ChatOllama; gracefully degrade to deterministic fallback_text
    if no API key or local Ollama server is available.
    Returns (text, provider_used).
    """
    settings = get_settings()
    mode = settings.llm_provider.lower()
    messages = [SystemMessage(content=system_prompt), HumanMessage(content=user_prompt)]

    # 1. OpenAI GPT-4o-mini
    if mode in ("auto", "openai") and settings.openai_api_key:
        try:
            from langchain_openai import ChatOpenAI

            llm = ChatOpenAI(
                model=settings.openai_model,
                api_key=settings.openai_api_key,
                temperature=0.2,
                timeout=8,
            )
            res = await llm.ainvoke(messages)
            content = str(res.content).strip()
            if content:
                return content, f"openai:{settings.openai_model}"
        except Exception as exc:
            logger.warning("OpenAI LLM call failed, falling back: %s", exc)

    # 2. Local Ollama (Llama 3 8B)
    if mode in ("auto", "ollama") and await _is_ollama_model_ready(
        settings.ollama_base_url, settings.ollama_model
    ):
        try:
            from langchain_ollama import ChatOllama

            llm = ChatOllama(
                model=settings.ollama_model,
                base_url=settings.ollama_base_url,
                temperature=0.2,
            )
            res = await asyncio.wait_for(llm.ainvoke(messages), timeout=5.0)
            content = str(res.content).strip()
            if content:
                return content, f"ollama:{settings.ollama_model}"
        except Exception as exc:
            logger.warning("Ollama LLM call failed, falling back: %s", exc)

    # 3. Deterministic Rule-Based Mode
    return fallback_text, "rule_based"
