"""Envoi des e-mails de compte : SMTP, ou journal local pour le développement."""
import logging
import smtplib
import ssl
from email.message import EmailMessage

from app.config import settings

logger = logging.getLogger(__name__)
VERIFY_TTL = 24 * 3600
RESET_TTL = 3600


def enabled() -> bool:
    return settings.email_delivery in {"smtp", "console"}


def validate_settings() -> None:
    if settings.email_delivery not in {"off", "smtp", "console"}:
        raise RuntimeError("EMAIL_DELIVERY doit valoir off, smtp ou console.")
    if settings.email_verification_required and not enabled():
        raise RuntimeError("EMAIL_VERIFICATION_REQUIRED=true nécessite EMAIL_DELIVERY=smtp (ou console en développement).")
    if settings.email_delivery == "console" and settings.app_env == "production":
        raise RuntimeError("EMAIL_DELIVERY=console est interdit en production.")
    if settings.email_delivery == "smtp":
        if not settings.smtp_host or not settings.smtp_from:
            raise RuntimeError("EMAIL_DELIVERY=smtp nécessite SMTP_HOST et SMTP_FROM.")
        if settings.smtp_security not in {"starttls", "ssl", "none"}:
            raise RuntimeError("SMTP_SECURITY doit valoir starttls, ssl ou none.")
        if settings.smtp_security == "none" and settings.app_env == "production":
            raise RuntimeError("SMTP_SECURITY=none est interdit en production.")
    if enabled() and settings.app_env == "production" and not settings.public_base_url.startswith("https://"):
        raise RuntimeError("PUBLIC_BASE_URL doit utiliser HTTPS en production.")


def link(kind: str, token: str) -> str:
    if kind == "account-exists":
        return f"{settings.public_base_url.rstrip('/')}/ui/"
    # Le jeton est dans le fragment : il n'est ni envoyé au serveur ni conservé dans ses journaux.
    return f"{settings.public_base_url.rstrip('/')}/ui/#{kind}={token}"


def build(kind: str, to: str, name: str, token: str) -> EmailMessage:
    message = EmailMessage()
    message["To"] = to
    message["From"] = settings.smtp_from or "zephyr@localhost"
    url = link(kind, token)
    if kind == "verify-email":
        message["Subject"] = "Confirmez votre adresse e-mail Zéphyr"
        message.set_content(
            f"Bonjour {name},\n\nConfirmez votre adresse e-mail en ouvrant ce lien "
            f"(valable 24 heures) :\n\n{url}\n\nSi vous n'avez pas créé de compte Zéphyr, "
            "ignorez ce message.\n")
    elif kind == "account-exists":
        message["Subject"] = "Vous avez déjà un compte Zéphyr"
        message.set_content(
            f"Bonjour {name},\n\nQuelqu'un vient de tenter de créer un compte Zéphyr avec cette adresse, "
            f"mais vous en avez déjà un. Connectez-vous ici :\n\n{url}\n\nSi vous avez oublié votre mot de "
            "passe, utilisez « Mot de passe oublié » sur la page de connexion. Si ce n'était pas vous, "
            "ignorez ce message : rien n'a été modifié.\n")
    else:
        message["Subject"] = "Réinitialisation de votre mot de passe Zéphyr"
        message.set_content(
            f"Bonjour {name},\n\nPour choisir un nouveau mot de passe, ouvrez ce lien "
            f"(valable 1 heure, utilisable une seule fois) :\n\n{url}\n\nSi vous n'avez pas "
            "demandé cette réinitialisation, ignorez ce message : votre mot de passe actuel "
            "reste valide.\n")
    return message


def deliver(message: EmailMessage) -> None:
    """Remplaçable dans les tests. Les erreurs sont journalisées sans révéler l'adresse."""
    if settings.email_delivery == "console":
        logger.warning("E-mail de développement pour %s\n%s", message["To"], message.get_content())
        return
    context = ssl.create_default_context()
    if settings.smtp_security == "ssl":
        client = smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, timeout=15, context=context)
    else:
        client = smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15)
    with client:
        if settings.smtp_security == "starttls":
            client.starttls(context=context)
        if settings.smtp_username:
            client.login(settings.smtp_username, settings.smtp_password)
        client.send_message(message)


def send(kind: str, to: str, name: str, token: str) -> None:
    try:
        deliver(build(kind, to, name, token))
    except Exception:
        logger.exception("Échec d'envoi de l'e-mail de compte (%s)", kind)
