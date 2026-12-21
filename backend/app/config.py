from pydantic_settings import BaseSettings, SettingsConfigDict
from pathlib import Path


class Settings(BaseSettings):
    # Application
    app_name: str = "Zéphyr"
    app_env: str = "development"
    debug: bool = True
    auth_enabled: bool = True
    auth_cookie_secure: bool = False
    persistence_enabled: bool = True
    # Autorise plusieurs workers API : verrou fichier par apprenant et rechargement
    # de l'état depuis SQLite à chaque requête. Inutile (et plus lent) avec un seul processus.
    multi_process: bool = False
    # true derrière un reverse proxy de confiance : l'IP cliente est la dernière entrée de X-Forwarded-For.
    trust_proxy_headers: bool = False
    database_path: str = str(
        Path(__file__).resolve().parents[1] / "data" / "zephyr.sqlite3"
    )

    # E-mails (confirmation d'adresse et réinitialisation du mot de passe)
    # off : aucun envoi ; smtp : serveur SMTP ; console : écrit les liens dans les logs (développement).
    email_delivery: str = "off"
    email_verification_required: bool = False
    public_base_url: str = "http://127.0.0.1:8000"
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_security: str = "starttls"  # starttls | ssl | none
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from: str = ""

    # OpenRouter
    openrouter_api_key: str = ""
    openrouter_model: str = ""
    # Modèles de secours séparés par des virgules (ex. openrouter/free), essayés si le modèle principal échoue.
    openrouter_fallback_models: str = ""
    # Requêtes vers les routes IA par compte et par tranche de 15 minutes (0 : sans limite).
    llm_rate_limit: int = 120

    # Frontend
    frontend_url: str = "http://localhost:4000"

    # Configuration
    model_config = SettingsConfigDict(
        # Chemin absolu : le fichier est lu quel que soit le dossier de lancement.
        env_file=str(Path(__file__).resolve().parents[1] / ".env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )


settings = Settings()
