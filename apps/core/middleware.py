"""Headers that tell the browser what this site may do."""
from django.conf import settings

# Scripts, styles, fonts and pictures load only from this site, and inline code
# never runs. Text that slips into the page as HTML therefore can't do anything.
POLICY = {
    'default-src': "'none'",
    'script-src': "'self'",
    'style-src': "'self'",
    'img-src': "'self' data:",
    'font-src': "'self'",
    'connect-src': "'self'",
    'form-action': "'self'",
    'base-uri': "'none'",
    'frame-ancestors': "'none'",
}

CONTENT_SECURITY_POLICY = '; '.join(f'{name} {value}' for name, value in POLICY.items())

# On the public page scripts also can't turn text into HTML. The admin's older
# libraries still do that, so they go without this one rule.
PAGE_POLICY = f"{CONTENT_SECURITY_POLICY}; require-trusted-types-for 'script'; trusted-types 'none'"

# The static copy carries its rules in the page. There browsers ignore frame-ancestors.
META_POLICY = PAGE_POLICY.replace("; frame-ancestors 'none'", '')

PERMISSIONS_POLICY = ', '.join(f'{name}=()' for name in (
    'accelerometer', 'autoplay', 'browsing-topics', 'camera', 'display-capture',
    'geolocation', 'gyroscope', 'magnetometer', 'microphone', 'midi', 'payment', 'usb',
))


class SecurityHeadersMiddleware:

    def __init__(self, get_response):
        self.get_response = get_response
        self.admin_prefix = f'/{settings.ADMIN_PATH}'

    def __call__(self, request):
        response = self.get_response(request)
        response.headers.setdefault('Permissions-Policy', PERMISSIONS_POLICY)
        response.headers.setdefault('Cross-Origin-Resource-Policy', 'same-origin')
        if request.path.startswith(self.admin_prefix):
            response.headers['Content-Security-Policy'] = CONTENT_SECURITY_POLICY
            response.headers['X-Robots-Tag'] = 'noindex, nofollow'
            response.headers['Referrer-Policy'] = 'same-origin'
        else:
            response.headers['Content-Security-Policy'] = PAGE_POLICY
        return response
