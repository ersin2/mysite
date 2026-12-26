from django.contrib import admin

from apps.contact.models import ContactMessage, SiteContactInfo
from apps.core.admin import SingleRecordAdmin


@admin.register(SiteContactInfo)
class SiteContactInfoAdmin(SingleRecordAdmin):
    list_display = ('email', 'phone', 'instagram_url', 'location')


@admin.register(ContactMessage)
class ContactMessageAdmin(admin.ModelAdmin):
    list_display = ('name', 'email', 'created_at', 'is_read', 'held')
    list_editable = ('is_read',)
    list_filter = ('held', 'is_read', 'created_at')
    search_fields = ('name', 'email', 'message')
    readonly_fields = ('name', 'email', 'message', 'created_at', 'held')

    def has_add_permission(self, request):
        return False
