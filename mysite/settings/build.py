"""Only for collectstatic while the Docker image is built. It can't serve the site."""
from secrets import token_urlsafe

from .base import *

SECRET_KEY = token_urlsafe(50)
