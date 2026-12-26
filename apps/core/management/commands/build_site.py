"""Write the page as plain files that any static host can serve."""
import os
import re
from pathlib import Path
from urllib.parse import urlsplit

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.template.loader import render_to_string

from apps.core.middleware import META_POLICY, PAGE_POLICY, PERMISSIONS_POLICY
from apps.my_portfolio.content import DEFAULT_PROJECTS


# Cloudflare Pages and Netlify read this file and send these headers. Other hosts have their own
# place for them, so the most important rules also stand in the page itself.
HEADERS = f'''/*
  Content-Security-Policy: {PAGE_POLICY}
  Strict-Transport-Security: max-age={60 * 60 * 24 * 365}
  X-Frame-Options: {settings.X_FRAME_OPTIONS}
  X-Content-Type-Options: nosniff
  Referrer-Policy: {settings.SECURE_REFERRER_POLICY}
  Permissions-Policy: {PERMISSIONS_POLICY}
  Cross-Origin-Opener-Policy: {settings.SECURE_CROSS_ORIGIN_OPENER_POLICY}
  Cross-Origin-Resource-Policy: same-origin
/static/*
  Cache-Control: public, max-age=31536000, immutable
'''


def address_from_host():
    """The address of the site: our own setting first, then what the host tells a build."""
    address = os.environ.get('SITE_URL') or os.environ.get('RENDER_EXTERNAL_URL') or ''
    if not address and (pages := os.environ.get('CF_PAGES_URL', '')):
        # Cloudflare gives the address of this one build, https://1a2b3c4d.name.pages.dev
        address = re.sub(r'^https://[\w-]+\.([\w-]+\.pages\.dev)', r'https://\1', pages)
    return address


class Command(BaseCommand):
    help = 'Builds the static copy of the site. Run it with --settings mysite.settings.pages.'
    requires_system_checks = []

    def add_arguments(self, parser):
        parser.add_argument('--url', default=address_from_host(), help='https://address of the site')

    def handle(self, *args, url, **options):
        if not settings.SETTINGS_MODULE.endswith('.pages'):
            raise CommandError('Run it with --settings mysite.settings.pages.')
        address = urlsplit(url)
        if address.scheme != 'https' or not address.hostname:
            raise CommandError('Give the address of the site: --url https://example.com')

        call_command('collectstatic', interactive=False, clear=True, verbosity=0)
        # Nothing can save a message here, so the copy goes without the form
        context = {
            'static_copy': True,
            'policy': META_POLICY,
            'projects': DEFAULT_PROJECTS,
            'home_url': f'https://{address.netloc}/',
        }
        folder = Path(settings.STATIC_ROOT).parent
        for template in ('index.html', '404.html', 'robots.txt'):
            (folder / template).write_text(render_to_string(template, context), encoding='utf-8')
        (folder / '_headers').write_text(HEADERS, encoding='utf-8')
        self.stdout.write(f'The site is in {folder}')
