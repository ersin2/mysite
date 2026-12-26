"""Who is asking, and how often they may ask."""
import ipaddress

from django.conf import settings
from django.core.cache import cache


def client_address(request):
    """The visitor's address, which they can't choose themselves.

    Each trusted proxy adds one entry to the end of X-Forwarded-For. Everything
    before those entries was written by the visitor, so it is never used.
    """
    address = request.META.get('REMOTE_ADDR', '')
    if settings.TRUSTED_PROXIES:
        hops = [hop.strip() for hop in request.META.get('HTTP_X_FORWARDED_FOR', '').split(',')]
        if len(hops) >= settings.TRUSTED_PROXIES:
            address = hops[-settings.TRUSTED_PROXIES]
    try:
        ip = ipaddress.ip_address(address)
    except ValueError:
        return 'unknown'
    # One home connection owns a whole /64 of IPv6 addresses.
    if ip.version == 6 and not ip.ipv4_mapped:
        return str(ipaddress.ip_network((ip, 64), strict=False).network_address)
    return str(getattr(ip, 'ipv4_mapped', None) or ip)


def count(name, seconds):
    """Count one more event and return the total for this period.

    add() and incr() are atomic, so requests sent at the same moment can't slip past.
    """
    key = f'limit:{name}'
    cache.add(key, 0, seconds)
    try:
        return cache.incr(key)
    except ValueError:  # It expired between the two calls.
        cache.set(key, 1, seconds)
        return 1


def total(name):
    return cache.get(f'limit:{name}', 0)
