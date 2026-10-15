"""Django settings for the MANAVEX company site.

Secrets and per-environment values come from environment variables (or a local
.env file) via python-decouple. See .env.example for every variable.
"""
import sys
from pathlib import Path
from urllib.parse import parse_qsl, unquote, urlparse

from decouple import Csv, UndefinedValueError, config
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent

try:
    SECRET_KEY = config("SECRET_KEY")
except UndefinedValueError:
    raise ImproperlyConfigured("SECRET_KEY is not set. Put it in .env (see .env.example).") from None
DEBUG = config("DEBUG", default=False, cast=bool)
ALLOWED_HOSTS = config("ALLOWED_HOSTS", default="localhost,127.0.0.1", cast=Csv())
CSRF_TRUSTED_ORIGINS = config("CSRF_TRUSTED_ORIGINS", default="", cast=Csv())

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "studio",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    # Serves collected static files from the app process; no nginx/S3 needed.
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "manavex.urls"
WSGI_APPLICATION = "manavex.wsgi.application"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]


def _database_from_url(url):
    """postgres://user:pass@host:port/dbname?sslmode=require -> DATABASES entry."""
    parsed = urlparse(url)
    if parsed.scheme not in ("postgres", "postgresql"):
        raise ImproperlyConfigured(f"DATABASE_URL must be postgres://…, got {parsed.scheme!r}.")
    entry = {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": unquote(parsed.path.lstrip("/")),
        "USER": unquote(parsed.username or ""),
        "PASSWORD": unquote(parsed.password or ""),
        "HOST": parsed.hostname or "",
        "PORT": str(parsed.port or ""),
    }
    options = dict(parse_qsl(parsed.query))
    if options:
        entry["OPTIONS"] = options
    return entry


# The site stores one thing (project inquiries), so SQLite is a fine default;
# set DATABASE_URL to use PostgreSQL in production.
DATABASE_URL = config("DATABASE_URL", default="")
DATABASES = {
    "default": _database_from_url(DATABASE_URL) if DATABASE_URL else {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": BASE_DIR / "db.sqlite3",
    }
}

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = config("TIME_ZONE", default="Asia/Kolkata")
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
# Content hash in every filename: a deploy changes the URL, so a cached old
# stylesheet or script can never be paired with new HTML.
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}
# Tests render pages without running collectstatic first; e2e/check.py covers
# the real manifest.
if sys.argv[1:2] == ["test"]:
    STORAGES["staticfiles"]["BACKEND"] = "django.contrib.staticfiles.storage.StaticFilesStorage"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# --- Production hardening ----------------------------------------------------
# Turn on once TLS terminates in front of the app; on plain HTTP it would cause
# a redirect loop.
SECURE_SSL = config("SECURE_SSL", default=False, cast=bool)
if SECURE_SSL:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_SSL_REDIRECT = True
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_HSTS_SECONDS = 31536000
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True

# Which request header holds the visitor's IP, for throttling the AI guide and
# the inquiry form. Only trust forwarded headers when a proxy really is in
# front (otherwise anyone can forge them to dodge the limit).
CLIENT_IP_HEADERS = config(
    "CLIENT_IP_HEADERS",
    default="HTTP_CF_CONNECTING_IP,HTTP_X_FORWARDED_FOR,REMOTE_ADDR" if SECURE_SSL else "REMOTE_ADDR",
    cast=Csv(),
)

# --- Email --------------------------------------------------------------------
# Empty EMAIL_HOST prints mail to the console (local dev).
EMAIL_HOST = config("EMAIL_HOST", default="")
EMAIL_PORT = config("EMAIL_PORT", default=587, cast=int)
EMAIL_USE_TLS = config("EMAIL_USE_TLS", default=True, cast=bool)
EMAIL_HOST_USER = config("EMAIL_HOST_USER", default="")
EMAIL_HOST_PASSWORD = config("EMAIL_HOST_PASSWORD", default="")
EMAIL_BACKEND = (
    "django.core.mail.backends.smtp.EmailBackend" if EMAIL_HOST
    else "django.core.mail.backends.console.EmailBackend"
)
EMAIL_TIMEOUT = 20
DEFAULT_FROM_EMAIL = config("DEFAULT_FROM_EMAIL", default="MANAVEX <noreply@localhost>")

# --- Company contact channels ---------------------------------------------------
# Configuration, not content: an empty value hides that button instead of
# showing a made-up address. MANAVEX_CONTACT_EMAIL also receives inquiry
# notifications (inquiries are always stored in /admin/ regardless).
# WhatsApp: full number with country code, digits only, e.g. 919876543210.
MANAVEX_CONTACT_EMAIL = config("MANAVEX_CONTACT_EMAIL", default="")
MANAVEX_WHATSAPP = config("MANAVEX_WHATSAPP", default="")
MANAVEX_LINKEDIN_URL = config("MANAVEX_LINKEDIN_URL", default="")
MANAVEX_GITHUB_URL = config("MANAVEX_GITHUB_URL", default="")
MANAVEX_CALL_URL = config("MANAVEX_CALL_URL", default="")  # Cal.com / Calendly booking link
SITE_URL = config("SITE_URL", default="")  # absolute origin for Open Graph, e.g. https://manavex.com
# Vercel sets VERCEL=1; its Web Analytics script only exists on Vercel deployments.
VERCEL_ANALYTICS = config("VERCEL", default=False, cast=bool)

# --- AI studio guide (studio/assistant.py) -----------------------------------
# Claude, via the official anthropic SDK. Without a key the guide answers from
# the local fact router instead (same approved facts, no model).
AI_ENABLED = config("AI_ENABLED", default=True, cast=bool)
ANTHROPIC_API_KEY = config("ANTHROPIC_API_KEY", default="")
AI_MODEL = config("AI_MODEL", default="claude-opus-5-5")
AI_TIMEOUT_SECONDS = config("AI_TIMEOUT_SECONDS", default=25, cast=float)

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {"standard": {"format": "{asctime} {levelname:<8} {name}: {message}", "style": "{"}},
    "handlers": {"console": {"class": "logging.StreamHandler", "formatter": "standard"}},
    "root": {"handlers": ["console"], "level": "WARNING"},
    "loggers": {
        "django.request": {"handlers": ["console"], "level": "ERROR", "propagate": False},
        "studio": {"handlers": ["console"], "level": config("LOG_LEVEL", default="INFO"), "propagate": False},
    },
}
