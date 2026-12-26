from django.db import models


class SiteContactInfo(models.Model):
    """Contact details shown on the page. The admin keeps a single record."""

    email = models.EmailField(max_length=200, verbose_name='Contact Email')
    phone = models.CharField(max_length=50, blank=True, verbose_name='Phone Number')
    instagram_url = models.URLField(max_length=255, blank=True, verbose_name='Instagram URL')
    github_url = models.URLField(max_length=255, blank=True, verbose_name='GitHub URL')
    location = models.CharField(max_length=255, blank=True, verbose_name='Location / Working Hours')

    class Meta:
        verbose_name = 'Site Contact Info'
        verbose_name_plural = 'Site Contact Info'

    def __str__(self):
        return self.email


class ContactMessage(models.Model):
    """A message sent through the contact form, stored exactly as it was written."""

    name = models.CharField(max_length=150, verbose_name='Name')
    email = models.EmailField(verbose_name='Email')
    message = models.TextField(verbose_name='Message')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='Received At')
    is_read = models.BooleanField(default=False, verbose_name='Is Read')
    held = models.BooleanField(
        default=False, verbose_name='Held',
        help_text='Came after the daily limit for the whole site, so no email was sent about it.',
    )

    class Meta:
        verbose_name = 'Contact Message'
        verbose_name_plural = 'Contact Messages'
        ordering = ['-created_at']

    def __str__(self):
        return f'Message from {self.name}'
