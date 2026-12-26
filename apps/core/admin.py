from django.conf import settings
from django.contrib.admin import AdminSite, ModelAdmin
from django.forms import ValidationError
from django_otp import devices_for_user
from django_otp.admin import OTPAdminAuthenticationForm

from apps.core.auth import record_failure

WRONG = 'Неверное имя, пароль или код. После пяти ошибок вход закрывается на 15 минут.'


class CodeForm(OTPAdminAuthenticationForm):
    """Asks for the password and the phone code together.

    Every failure gives the same answer, so nobody learns that a password was right.
    """

    def _chosen_device(self, user):
        return next(devices_for_user(user, for_verify=True), None)

    def clean(self):
        try:
            return super().clean()
        except ValidationError as error:
            if self.get_user() is not None:  # The password was right and the code was not.
                record_failure(self.request)
            raise ValidationError(WRONG) from error


class SiteAdmin(AdminSite):
    """The admin, open only after a password and a code from the owner's phone."""

    login_form = CodeForm if settings.ADMIN_REQUIRES_CODE else None
    login_template = 'admin/login_with_code.html' if settings.ADMIN_REQUIRES_CODE else None

    def has_permission(self, request):
        allowed = super().has_permission(request)
        return allowed and (request.user.is_verified() or not settings.ADMIN_REQUIRES_CODE)


class SingleRecordAdmin(ModelAdmin):
    """For content that exists once: the Add button goes away after the first record."""

    def has_add_permission(self, request):
        return super().has_add_permission(request) and not self.model.objects.exists()
