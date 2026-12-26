import logging

from django.conf import settings
from django.core.mail import EmailMessage
from django.http import JsonResponse
from django.shortcuts import render
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_POST

from apps.contact.forms import ContactForm
from apps.core.limits import client_address, count

logger = logging.getLogger(__name__)

HOUR = 60 * 60
PER_VISITOR = 3        # messages an hour from one address
PER_SITE = 100         # messages a day from everyone together, the rest are held
HELD = 1000            # held messages a day, so a flood can't fill the disk

SENT = 'Message sent. Thank you.'
TOO_MANY = 'You have sent several messages already. Try again in an hour.'
SITE_FULL = 'The form is closed for today. Please write to me on LinkedIn.'


@never_cache
@require_POST
def send_message(request):
    form = ContactForm(request.POST)
    if not form.is_valid():
        errors = {field: messages[0] for field, messages in form.errors.items()}
        return _answer(request, 400, ' '.join(errors.values()), errors)

    if form.cleaned_data['website']:
        logger.info('Contact form: a spam program was turned away.')
        return _answer(request, 200, SENT)

    if count(f'contact:{client_address(request)}', HOUR) > PER_VISITOR:
        return _answer(request, 429, TOO_MANY)
    today = count('contact:site', 24 * HOUR)
    if today > PER_SITE + HELD:
        return _answer(request, 429, SITE_FULL)
    if today > PER_SITE:
        # A flood must not close the form for a real visitor, nor fill the owner's inbox.
        if today == PER_SITE + 1:
            logger.error('Contact form: over the daily limit, new messages are held.')
        form.instance.held = True

    message = form.save()
    if not message.held:
        _notify(message)
    return _answer(request, 200, SENT)


def _answer(request, status, text, errors=None):
    """JSON for the page's script, and a small page for a browser without it."""
    if 'application/json' in request.headers.get('Accept', ''):
        return JsonResponse({'message': text, 'errors': errors or {}}, status=status)
    return render(request, 'notice.html', {'title': text}, status=status)


def _notify(message):
    """Email the owner. The message is saved already, so a mail fault loses nothing."""
    if not settings.CONTACT_NOTIFY_EMAIL:
        return
    try:
        EmailMessage(
            subject='New message from ersin.dev',
            body=f'{message.name} <{message.email}>\n\n{message.message}',
            to=[settings.CONTACT_NOTIFY_EMAIL],
            reply_to=[message.email],
        ).send()
    except Exception:
        logger.exception('Contact form: message %s is saved, but the email about it failed.', message.pk)
