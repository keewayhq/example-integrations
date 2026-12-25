import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "only-for-this-sample")
DEBUG = True
ALLOWED_HOSTS = ["*"]
ROOT_URLCONF = "shop.urls"
INSTALLED_APPS = ["shop"]
MIDDLEWARE = ["django.middleware.common.CommonMiddleware", "django.middleware.csrf.CsrfViewMiddleware"]
DATABASES = {
    "default": {"ENGINE": "django.db.backends.sqlite3", "NAME": BASE_DIR / "shop.sqlite3"},
}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
USE_TZ = True

APP_URL = os.environ.get("APP_URL", "http://localhost:4242")
CLIENT_DIR = (BASE_DIR / os.environ.get("CLIENT_DIR", "../../clients/html")).resolve()
KEEWAY_WEBHOOK_SECRETS = [
    os.environ.get("KEEWAY_WEBHOOK_SECRET"),
    os.environ.get("KEEWAY_WEBHOOK_SECRET_OLD"),
]
