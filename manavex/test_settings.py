"""Settings for `manage.py test`: plain static storage, so tests need no collectstatic."""
from .settings import *  # noqa: F401,F403

STORAGES = {
    **STORAGES,  # noqa: F405
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
}
# Never call the real model from tests; the local answerer covers them.
ANTHROPIC_API_KEY = ""
AI_ENABLED = False
