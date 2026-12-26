from django.contrib import admin

from apps.core.admin import SingleRecordAdmin
from apps.intro.models import SiteText


@admin.register(SiteText)
class SiteTextAdmin(SingleRecordAdmin):
    list_display = ('title', 'about_page')
