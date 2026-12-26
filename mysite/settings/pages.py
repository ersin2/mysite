"""Only for build_site, which writes the page as plain files for a static host.

It needs no secret, no database and no server.
"""
from .build import *

STATIC_ROOT = Path(os.environ.get('SITE_OUTPUT', BASE_DIR / 'public')) / 'static'
STATICFILES_FINDERS = ['django.contrib.staticfiles.finders.FileSystemFinder']  # nothing of the admin
STORAGES = STORAGES | {
    'staticfiles': {'BACKEND': 'django.contrib.staticfiles.storage.ManifestStaticFilesStorage'},
}
DATABASES = {}
