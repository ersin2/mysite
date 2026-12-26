"""Production. Every secret comes from the environment, and there are no fallbacks."""
import dj_database_url
from django.core.exceptions import ImproperlyConfigured

from .base import *


def required(name):
    value = os.environ.get(name, '').strip()
    if not value:
        raise ImproperlyConfigured(f'Set {name}. See .env.example.')
    return value


SECRET_KEY = required('SECRET_KEY')
if len(SECRET_KEY) < 50 or len(set(SECRET_KEY)) < 10 or SECRET_KEY.startswith('django-insecure'):
    raise ImproperlyConfigured('SECRET_KEY must be random and at least 50 characters long.')

ALLOWED_HOSTS = [host.strip() for host in required('ALLOWED_HOSTS').split(',') if host.strip()]
if any('*' in host for host in ALLOWED_HOSTS):
    raise ImproperlyConfigured('ALLOWED_HOSTS must name each domain. A * is not allowed.')
CSRF_TRUSTED_ORIGINS = [f'https://{host.lstrip(".")}' for host in ALLOWED_HOSTS]

ADMIN_PATH = required('ADMIN_PATH').strip('/') + '/'
if len(ADMIN_PATH) < 13 or 'admin' in ADMIN_PATH.lower():
    raise ImproperlyConfigured('ADMIN_PATH needs 12 or more random characters, without the word admin.')

DATABASES = {
    'default': dj_database_url.parse(
        required('DATABASE_URL'), conn_max_age=60, conn_health_checks=True,
    ),
}
CACHES = {
    'default': {
        'BACKEND': 'django.core.cache.backends.redis.RedisCache',
        'LOCATION': required('REDIS_URL'),
        'KEY_PREFIX': 'mysite',
    }
}

# HTTPS ends at the proxy (Caddy), which sets both of these headers itself.
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
TRUSTED_PROXIES = int(os.environ.get('TRUSTED_PROXIES', '1'))

SECURE_SSL_REDIRECT = True
SECURE_HSTS_SECONDS = 60 * 60 * 24 * 365
# Preloading binds the domain and every subdomain to HTTPS inside the browsers themselves,
# and leaving that list takes months. So the owner turns it on, see README.
SECURE_HSTS_INCLUDE_SUBDOMAINS = SECURE_HSTS_PRELOAD = os.environ.get('HSTS_ALL_SUBDOMAINS') == '1'
SILENCED_SYSTEM_CHECKS = ['security.W005', 'security.W021']

# A browser accepts a __Host- cookie only over HTTPS and only from this exact
# host, so no other subdomain can plant one.
SESSION_COOKIE_SECURE = True
SESSION_COOKIE_NAME = '__Host-session'
CSRF_COOKIE_SECURE = True
CSRF_COOKIE_NAME = '__Host-csrf'

EMAIL_HOST = os.environ.get('EMAIL_HOST', '')
EMAIL_PORT = int(os.environ.get('EMAIL_PORT', '587'))
EMAIL_HOST_USER = os.environ.get('EMAIL_HOST_USER', '')
EMAIL_HOST_PASSWORD = os.environ.get('EMAIL_HOST_PASSWORD', '')
EMAIL_USE_TLS = True
EMAIL_TIMEOUT = 5
DEFAULT_FROM_EMAIL = os.environ.get('DEFAULT_FROM_EMAIL') or EMAIL_HOST_USER or 'site@localhost'

# Logs go to the container's output. They hold no names, addresses or messages.
LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'formatters': {
        'line': {'format': '{asctime} {levelname} {name} {message}', 'style': '{'},
    },
    'handlers': {
        'console': {'class': 'logging.StreamHandler', 'formatter': 'line'},
    },
    'root': {'handlers': ['console'], 'level': 'WARNING'},
    'loggers': {
        'django': {'handlers': ['console'], 'level': 'WARNING', 'propagate': False},
        'apps': {'handlers': ['console'], 'level': 'INFO', 'propagate': False},
    },
}
