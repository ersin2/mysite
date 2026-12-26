"""Rules for the public JSON address."""
from rest_framework.negotiation import BaseContentNegotiation
from rest_framework.throttling import SimpleRateThrottle

from apps.core.limits import client_address


class AlwaysJson(BaseContentNegotiation):
    """A browser asks for HTML and still gets JSON, not an error."""

    def select_parser(self, request, parsers):
        return parsers[0]

    def select_renderer(self, request, renderers, format_suffix=None):
        return renderers[0], renderers[0].media_type


class ApiThrottle(SimpleRateThrottle):
    rate = '60/min'

    def get_cache_key(self, request, view):
        return f'limit:api:{client_address(request)}'
