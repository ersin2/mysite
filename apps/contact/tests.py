from concurrent.futures import ThreadPoolExecutor

import pytest
from django.core import mail
from django.test import Client
from django.urls import reverse

from apps.contact.models import ContactMessage
from apps.core.limits import count

pytestmark = pytest.mark.django_db

GOOD = {'name': 'Aida', 'email': 'aida@example.com', 'message': 'Hello, I have a project for you.'}
JSON = {'Accept': 'application/json'}


def send(client, headers=JSON, address='192.0.2.1', **changes):
    return client.post(reverse('send_message'), GOOD | changes, headers=headers, REMOTE_ADDR=address)


def test_a_message_is_saved_as_it_was_written(client):
    text = 'Is 5 < 7 & "yes"?\nSecond line: O\'Brien'
    assert send(client, message=text).status_code == 200
    assert ContactMessage.objects.get().message == text


def test_a_browser_without_scripts_gets_a_page(client):
    response = send(client, headers={'Accept': 'text/html'})
    assert 'Message sent. Thank you.' in response.content.decode()


@pytest.mark.parametrize(('field', 'value'), [
    ('name', ''), ('name', '   '), ('name', 'A' * 101),
    ('email', ''), ('email', 'not an email'), ('email', 'a@example.com\nBcc: b@example.com'),
    ('email', 'a' * 150 + '@example.com'),
    ('message', ''), ('message', 'A' * 5001), ('message', 'null\x00byte'),
])
def test_bad_input_is_refused_and_named(client, field, value):
    response = send(client, **{field: value})
    assert response.status_code == 400
    assert list(response.json()['errors']) == [field]
    assert not ContactMessage.objects.exists()


def test_spam_program_is_told_nothing_and_saves_nothing(client):
    assert send(client, website='https://spam.example').status_code == 200
    assert not ContactMessage.objects.exists()


def test_reading_the_address_is_not_allowed(client):
    assert client.get(reverse('send_message')).status_code == 405


def test_a_form_from_another_site_is_refused():
    assert send(Client(enforce_csrf_checks=True)).status_code == 403


def test_a_huge_request_is_refused(client):
    assert send(client, message='A' * 200_000).status_code == 400


class TestLimit:

    def test_fourth_message_in_an_hour_is_refused(self, client):
        assert [send(client).status_code for _ in range(4)] == [200, 200, 200, 429]
        assert send(client, address='192.0.2.2').status_code == 200

    def test_a_mistake_does_not_use_up_a_message(self, client):
        for _ in range(5):
            send(client, email='wrong')
        assert send(client).status_code == 200

    def test_a_made_up_address_does_not_help(self, client):
        """Without a proxy the header is ignored."""
        codes = [send(client, headers=JSON | {'X-Forwarded-For': f'203.0.113.{n}'}).status_code for n in range(4)]
        assert codes[-1] == 429

    def test_a_made_up_address_does_not_help_behind_a_proxy(self, client, settings):
        """The proxy writes the last entry. Whatever stands before it is a lie."""
        settings.TRUSTED_PROXIES = 1
        codes = [
            send(client, headers=JSON | {'X-Forwarded-For': f'203.0.113.{n}, 198.51.100.7'}).status_code
            for n in range(4)
        ]
        assert codes[-1] == 429

    def test_visitors_behind_a_proxy_have_separate_limits(self, client, settings):
        settings.TRUSTED_PROXIES = 1
        codes = [send(client, headers=JSON | {'X-Forwarded-For': f'198.51.100.{n}'}).status_code for n in range(5)]
        assert codes == [200] * 5

    def test_one_ipv6_network_is_one_visitor(self, client):
        codes = [send(client, address=f'2001:db8:1:2::{n}').status_code for n in range(4)]
        assert codes[-1] == 429

    def test_after_the_daily_limit_messages_are_held_without_an_email(self, client, settings):
        settings.CONTACT_NOTIFY_EMAIL = 'owner@example.com'
        for _ in range(99):
            count('contact:site', 60)
        assert send(client).status_code == 200
        assert send(client).status_code == 200
        assert [m.held for m in ContactMessage.objects.order_by('pk')] == [False, True]
        assert len(mail.outbox) == 1

    def test_a_flood_ends_at_a_hard_limit(self, client):
        for _ in range(1100):
            count('contact:site', 60)
        response = send(client)
        assert response.status_code == 429
        assert 'closed for today' in response.json()['message']
        assert not ContactMessage.objects.exists()

    def test_requests_at_the_same_moment_are_all_counted(self):
        with ThreadPoolExecutor(8) as pool:
            totals = list(pool.map(lambda _: count('race', 60), range(200)))
        assert sorted(totals) == list(range(1, 201))


class TestEmail:

    def test_owner_gets_an_email_and_can_answer_it(self, client, settings):
        settings.CONTACT_NOTIFY_EMAIL = 'owner@example.com'
        send(client)
        [email] = mail.outbox
        assert email.to == ['owner@example.com']
        assert email.reply_to == ['aida@example.com']

    def test_a_mail_fault_does_not_lose_the_message(self, client, settings):
        settings.CONTACT_NOTIFY_EMAIL = 'owner@example.com'
        settings.EMAIL_BACKEND = 'no.such.backend'
        assert send(client).status_code == 200
        assert ContactMessage.objects.count() == 1
