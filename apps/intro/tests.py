import re

import pytest
from django.core.management import call_command
from django.test import Client
from django.urls import reverse

from apps.contact.models import ContactMessage, SiteContactInfo
from apps.my_portfolio.content import DEFAULT_PROJECTS
from apps.my_portfolio.models import PortfolioProject

pytestmark = pytest.mark.django_db


@pytest.fixture
def page(client):
    return client.get(reverse('index')).content.decode()


def test_shows_every_default_project_when_the_database_is_empty(page):
    for project in DEFAULT_PROJECTS:
        assert f'<h3>{project["title"]}</h3>' in page


def test_a_project_from_the_admin_comes_first(client):
    PortfolioProject.objects.create(
        title='Test project',
        description='Summary line\nFirst point',
        tech_tags='Python, Django REST Framework',
    )
    page = client.get(reverse('index')).content.decode()
    assert '<li>First point</li>' in page
    assert 'Python, Django REST Framework' in page
    assert page.index('<h3>Test project</h3>') < page.index('<h3>CVAI</h3>')


def test_a_project_from_the_admin_replaces_the_one_with_its_title(client):
    PortfolioProject.objects.create(title='CVAI', description='New text', tech_tags='Django')
    page = client.get(reverse('index')).content.decode()
    assert page.count('<h3>CVAI</h3>') == 1
    assert 'New text' in page


def test_an_edit_in_the_admin_shows_at_once(client):
    client.get(reverse('index'))
    SiteContactInfo.objects.create(email='hello@example.com')
    assert 'mailto:hello@example.com' in client.get(reverse('index')).content.decode()


def test_every_visitor_gets_a_form_that_works():
    Client().get(reverse('index'))
    visitor = Client(enforce_csrf_checks=True)
    page = visitor.get(reverse('index')).content.decode()
    token = re.search(r'name="csrfmiddlewaretoken" value="([^"]+)"', page).group(1)
    response = visitor.post(reverse('send_message'), {
        'name': 'Visitor', 'email': 'visitor@example.com', 'message': 'Hello', 'csrfmiddlewaretoken': token,
    })
    assert response.status_code == 200
    assert ContactMessage.objects.count() == 1


def test_no_shared_cache_may_keep_the_page(client):
    assert 'private' in client.get(reverse('index'))['Cache-Control']


def test_the_page_has_no_inline_code_that_the_policy_would_block(page):
    assert not re.search(r'<script(?![^>]*\ssrc=)', page)
    assert not re.search(r'<style|\sstyle=|\son\w+=|javascript:', page)


def test_text_from_the_database_is_never_run_as_html(client):
    PortfolioProject.objects.create(
        title='<script>alert(1)</script>', description='"><img src=x onerror=alert(1)>', tech_tags='<b>x</b>',
    )
    page = client.get(reverse('index')).content.decode()
    assert '<script>alert' not in page and '<img src=x' not in page and '<b>x</b>' not in page


def test_missing_page(client):
    response = client.get('/nothing-here/')
    assert response.status_code == 404
    assert 'This page does not exist.' in response.content.decode()


def test_every_file_that_the_pages_use_exists(client, settings, tmp_path):
    """On a server one wrong file name turns the whole page into an error."""
    settings.STATIC_ROOT = tmp_path
    settings.STORAGES = settings.STORAGES | {
        'staticfiles': {'BACKEND': 'whitenoise.storage.CompressedManifestStaticFilesStorage'},
    }
    call_command('collectstatic', interactive=False, verbosity=0)
    assert client.get(reverse('index')).status_code == 200
    assert client.get('/nothing-here/').status_code == 404
