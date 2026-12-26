"""Connect a phone app such as Google Authenticator to an admin account."""
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django_otp.plugins.otp_totp.models import TOTPDevice
from qrcode import QRCode


class Command(BaseCommand):
    help = 'Shows a QR code for the authenticator app. Running it again replaces the old one.'

    def add_arguments(self, parser):
        parser.add_argument('username')

    def handle(self, *args, username, **options):
        user = get_user_model().objects.filter(username=username, is_staff=True).first()
        if user is None:
            raise CommandError(f'There is no admin called {username}. Run createsuperuser first.')

        TOTPDevice.objects.filter(user=user).delete()
        device = TOTPDevice.objects.create(user=user, name='phone', confirmed=False)
        code = QRCode(border=1)
        code.add_data(device.config_url)
        code.print_ascii(out=self.stdout, invert=True)
        self.stdout.write('Scan it with Google Authenticator or a similar app.')

        if not device.verify_token(input('Code from the app: ').strip()):
            device.delete()
            raise CommandError('That code is wrong. Run the command again.')
        device.confirmed = True
        device.save()
        self.stdout.write(self.style.SUCCESS('Done. The admin now asks for this code.'))
