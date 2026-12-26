"""Local development. Never use these settings on a server."""
from .base import *

DEBUG = True

# Only good on a laptop: this repository is public, so everyone can read it.
SECRET_KEY = 'django-insecure-development-only'  # nosec B105
ALLOWED_HOSTS = ['localhost', '127.0.0.1', '[::1]']

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': BASE_DIR / 'db.sqlite3',
    }
}

# In-memory cache, so Redis isn't needed. Rate limits reset on every restart.
CACHES = {'default': {'BACKEND': 'django.core.cache.backends.locmem.LocMemCache'}}

# Plain file names, so an edit shows after a page reload.
STORAGES['staticfiles'] = {'BACKEND': 'django.contrib.staticfiles.storage.StaticFilesStorage'}

ADMIN_REQUIRES_CODE = False
EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'
