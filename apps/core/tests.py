import os
import re
import subprocess
import sys

import pytest
from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.test import Client
from django_otp.oath import totp
from django_otp.plugins.otp_totp.models import TOTPDevice

from apps.contact.models import ContactMessage
from apps.my_portfolio.content import DEFAULT_PROJECTS

PASSWORD = 'correct horse battery'
GOOD_ENVIRONMENT = {
    'SECRET_KEY': 'Vq7-' + 'kT3xZ_m9Rw' * 6,
    'ALLOWED_HOSTS': 'example.com',
    'ADMIN_PATH': 'quiet-door-8f3k',
    'DATABASE_URL': 'sqlite://:memory:',
    'REDIS_URL': 'redis://127.0.0.1:6379/0',
}


def production(code='', **changes):
    """Start the production settings in a clean process and return what it prints."""
    environment = {'PATH': os.environ['PATH'], 'DJANGO_SETTINGS_MODULE': 'mysite.settings.prod'}
    environment |= {name: value for name, value in (GOOD_ENVIRONMENT | changes).items() if value is not None}
    return subprocess.run(
        [sys.executable, '-c', f'import django; django.setup()\n{code}'],
        cwd=settings.BASE_DIR, env=environment, capture_output=True, text=True,
    )


class TestProductionSettings:

    def test_start_with_a_full_environment(self):
        result = production('from django.core.management import call_command as c; c("check", deploy=True, fail_level="WARNING")')
        assert result.returncode == 0, result.stderr

    @pytest.mark.parametrize('name', GOOD_ENVIRONMENT)
    def test_do_not_start_without_a_setting(self, name):
        result = production(**{name: None})
        assert result.returncode and f'Set {name}' in result.stderr

    @pytest.mark.parametrize('changes', [
        {'SECRET_KEY': 'short'},
        {'SECRET_KEY': 'django-insecure-' + 'k9' * 30},
        {'ALLOWED_HOSTS': '*'},
        {'ALLOWED_HOSTS': 'example.com,*'},
        {'ADMIN_PATH': 'admin'},
        {'ADMIN_PATH': 'my-secret-admin-door'},
    ])
    def test_do_not_start_with_a_weak_setting(self, changes):
        result = production(**changes)
        assert result.returncode and 'ImproperlyConfigured' in result.stderr

    def test_browser_rules_over_https(self):
        result = production('''
from django.test import Client
page = lambda **k: Client().get("/robots.txt", HTTP_HOST=k.pop("host", "example.com"), **k)
print(page().status_code, page()["Location"])
https = page(HTTP_X_FORWARDED_PROTO="https")
print(https.status_code, https["Strict-Transport-Security"])
print(page(host="evil.example", HTTP_X_FORWARDED_PROTO="https").status_code)
''')
        assert result.stdout.splitlines() == [
            '301 https://example.com/robots.txt',
            '200 max-age=31536000',
            '400',
        ], result.stderr

    def test_the_owner_decides_about_all_subdomains(self):
        rule = 'from django.conf import settings; print(settings.SECURE_HSTS_INCLUDE_SUBDOMAINS, settings.SECURE_HSTS_PRELOAD)'
        assert production(rule).stdout.strip() == 'False False'
        assert production(rule, HSTS_ALL_SUBDOMAINS='1').stdout.strip() == 'True True'


@pytest.mark.django_db
@pytest.mark.parametrize('address', ['/', '/robots.txt', '/api/projects/', '/missing/', f'/{settings.ADMIN_PATH}login/'])
def test_every_answer_carries_the_browser_rules(client, address):
    headers = client.get(address).headers
    policy = headers['Content-Security-Policy']
    assert "default-src 'none'" in policy and 'unsafe' not in policy
    assert headers['X-Content-Type-Options'] == 'nosniff'
    assert headers['X-Frame-Options'] == 'DENY'
    assert headers['Referrer-Policy']
    assert 'camera=()' in headers['Permissions-Policy']


def test_robots_file_does_not_say_where_the_admin_is(client):
    text = client.get('/robots.txt').content.decode()
    assert settings.ADMIN_PATH.strip('/') not in text and 'Disallow' not in text


@pytest.mark.django_db
class TestAdmin:
    login = f'/{settings.ADMIN_PATH}login/'

    @pytest.fixture
    def owner(self):
        return get_user_model().objects.create_superuser('ersin', password=PASSWORD)

    def enter(self, client, password=PASSWORD, **extra):
        response = client.post(self.login, {'username': 'ersin', 'password': password, **extra}, REMOTE_ADDR='192.0.2.9')
        return response.status_code == 302

    def test_the_right_password_opens_it(self, client, owner):
        assert self.enter(client)
        assert client.get(f'/{settings.ADMIN_PATH}').status_code == 200

    def test_five_wrong_passwords_close_it_even_for_the_right_one(self, owner):
        assert not any(self.enter(Client(), 'wrong') for _ in range(5))
        assert not self.enter(Client())

    def test_a_password_is_stored_with_argon2(self, owner):
        assert owner.password.startswith('argon2$')

    def test_a_message_is_shown_as_text(self, client, owner):
        message = ContactMessage.objects.create(name='<script>alert(1)</script>', email='a@example.com', message='<img src=x onerror=alert(1)>')
        client.force_login(owner)
        for address in ('', f'{message.pk}/change/'):
            page = client.get(f'/{settings.ADMIN_PATH}contact/contactmessage/{address}').content.decode()
            assert '&lt;script&gt;' in page
            assert '<script>alert' not in page and '<img src=x' not in page


@pytest.mark.django_db
class TestPhoneCode:
    """The production admin: a password alone is not enough."""

    @pytest.fixture(autouse=True)
    def with_codes(self, settings, monkeypatch):
        from django.contrib import admin
        from apps.core.admin import CodeForm
        settings.ADMIN_REQUIRES_CODE = True
        monkeypatch.setattr(admin.site, 'login_form', CodeForm)
        monkeypatch.setattr(admin.site, 'login_template', 'admin/login_with_code.html')

    @pytest.fixture
    def phone(self):
        owner = get_user_model().objects.create_superuser('ersin', password=PASSWORD)
        return TOTPDevice.objects.create(user=owner, name='phone')

    enter, login = TestAdmin.enter, TestAdmin.login

    def test_password_and_code_open_it(self, client, phone):
        assert self.enter(client, otp_token=f'{totp(phone.bin_key):06}')
        assert client.get(f'/{settings.ADMIN_PATH}').status_code == 200

    def test_password_alone_does_not(self, client, phone):
        assert not self.enter(client)
        assert not self.enter(client, otp_token='000000')
        client.login(username='ersin', password=PASSWORD)
        assert client.get(f'/{settings.ADMIN_PATH}').status_code == 302

    def test_an_owner_without_a_phone_is_refused(self, client):
        get_user_model().objects.create_superuser('ersin', password=PASSWORD)
        assert not self.enter(client, otp_token='123456')

    def test_the_same_code_does_not_work_twice(self, phone):
        code = f'{totp(phone.bin_key):06}'
        assert self.enter(Client(), otp_token=code)
        assert not self.enter(Client(), otp_token=code)

    def test_a_right_password_is_not_given_away(self, phone):
        def answer(password):
            page = Client().post(self.login, {'username': 'ersin', 'password': password, 'otp_token': '000000'})
            return page.context['form'].non_field_errors()
        assert answer(PASSWORD) == answer('wrong')


@pytest.mark.django_db(transaction=True)
def test_an_old_database_keeps_its_text():
    executor = MigrationExecutor(connection)
    executor.migrate([('intro', '0008_alter_intro_icon')])
    old = executor.loader.project_state([('intro', '0008_alter_intro_icon')]).apps.get_model('intro', 'intro')
    old.objects.create(title='My title', about_page='About me', image='a.png', Image1='b.png', icon='c.png')

    executor = MigrationExecutor(connection)
    executor.migrate(executor.loader.graph.leaf_nodes())
    from apps.intro.models import SiteText
    assert SiteText.objects.get().about_page == 'About me'


class TestStaticCopy:

    @staticmethod
    def build(folder, *options, **environment):
        """Build it the way a host does: a clean process without a single secret."""
        return subprocess.run(
            [sys.executable, 'manage.py', 'build_site', '--settings', 'mysite.settings.pages', *options],
            cwd=settings.BASE_DIR, env={'PATH': os.environ['PATH'], 'SITE_OUTPUT': str(folder)} | environment,
            capture_output=True, text=True,
        )

    def test_is_complete_without_a_server(self, tmp_path):
        result = self.build(tmp_path, '--url', 'https://example.com')
        assert result.returncode == 0, result.stderr
        page = (tmp_path / 'index.html').read_text(encoding='utf-8')

        used = set(re.findall(r'/static/[^"\')]+', page + (tmp_path / '404.html').read_text(encoding='utf-8')))
        assert len(used) > 8 and all((tmp_path / name.lstrip('/')).is_file() for name in used)
        assert all(re.search(r'\.[0-9a-f]{12}\.\w+$', name) for name in used)
        for project in DEFAULT_PROJECTS:
            assert f'<h3>{project["title"]}</h3>' in page
        assert '<link rel="canonical" href="https://example.com/">' in page

        assert '<form' not in page and 'csrf' not in page
        assert 'href="mailto:' in page
        assert page.index('Content-Security-Policy') < page.index('<link')
        assert not (tmp_path / 'static' / 'admin').exists()

        headers = (tmp_path / '_headers').read_text(encoding='utf-8')
        assert "frame-ancestors 'none'" in headers and 'nosniff' in headers
        assert all(len(line) < 2000 for line in headers.splitlines())

    @pytest.mark.parametrize(('environment', 'address'), [
        ({'CF_PAGES_URL': 'https://1a2b3c4d.ersin.pages.dev'}, 'https://ersin.pages.dev/'),
        ({'RENDER_EXTERNAL_URL': 'https://ersin.onrender.com'}, 'https://ersin.onrender.com/'),
        ({'SITE_URL': 'https://example.com', 'CF_PAGES_URL': 'https://1a2b3c4d.ersin.pages.dev'}, 'https://example.com/'),
    ])
    def test_learns_its_address_from_the_host(self, tmp_path, environment, address):
        assert self.build(tmp_path, **environment).returncode == 0
        assert f'<link rel="canonical" href="{address}">' in (tmp_path / 'index.html').read_text(encoding='utf-8')

    def test_needs_the_address_of_the_site(self, tmp_path):
        for options in ([], ['--url', 'http://example.com']):
            result = self.build(tmp_path, *options)
            assert result.returncode and 'Give the address' in result.stderr
