"""Backend configuration loaded from environment variables / .env."""

from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


ROOT_ENV = Path(__file__).resolve().parents[2] / ".env"
LOCAL_ENV = Path(__file__).resolve().parents[1] / ".env"
ENV_FILE = ROOT_ENV if ROOT_ENV.exists() else LOCAL_ENV


class Settings(BaseSettings):
    """Application settings with safe sandbox defaults."""

    env: str = "development"
    demo_mode: bool = True
    allow_real_emergency_calls: bool = False
    emergency_number: str = "112"
    demo_redirect_phone: str = "+919999999999"
    gsm_shared_secret: str = "safeguard-gsm-demo-secret"

    backend_host: str = "0.0.0.0"
    backend_port: int = 8000
    secret_key: str = "safeguard-local-dev-secret-key-2026"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24 * 7
    database_url: str = "sqlite:///./safeguard.db"
    public_app_url: str = "http://localhost:5173"

    # LLM settings
    llm_provider: str = "auto"  # auto | openai | ollama | rule_based
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "llama3"

    # Twilio settings
    twilio_account_sid: str = ""
    twilio_auth_token: str = ""
    twilio_phone_number: str = ""
    twilio_whatsapp_number: str = "whatsapp:+14155238886"

    # Maps & OAuth
    google_maps_api_key: str = ""
    google_client_id: str = ""

    # Supabase Auth (publishable key is safe for public clients)
    supabase_url: str = "https://jfdyctdpryfexdybwage.supabase.co"
    supabase_publishable_key: str = "sb_publishable_SfhqSVNz6wJ837UjHtqjAw_gUnj20tP"

    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE) if ENV_FILE.exists() else None,
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def is_production_dialing_allowed(self) -> bool:
        """Real 112 dialing is strictly blocked unless ENV=production and explicitly enabled."""
        return (
            self.env.lower() == "production"
            and not self.demo_mode
            and self.allow_real_emergency_calls
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()
