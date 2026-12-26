"""Password sign-in that slows down guessing."""
import logging

from django.contrib.auth.backends import ModelBackend
from django.core.exceptions import PermissionDenied

from apps.core.limits import client_address, count, total

logger = logging.getLogger(__name__)

FAILURES = 5
PERIOD = 15 * 60


def record_failure(request):
    count(f'login:{client_address(request)}', PERIOD)


class LimitedModelBackend(ModelBackend):
    """After five wrong passwords or codes, one address waits up to fifteen minutes."""

    def authenticate(self, request, username=None, password=None, **kwargs):
        if request and total(f'login:{client_address(request)}') >= FAILURES:
            logger.warning('Sign-in blocked: five failures from one address.')
            raise PermissionDenied
        user = super().authenticate(request, username=username, password=password, **kwargs)
        if request and user is None:
            record_failure(request)
        return user
