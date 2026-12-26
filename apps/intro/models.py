from django.db import models


class SiteText(models.Model):
    """The page title and the text under the headline. The admin keeps a single record."""

    title = models.CharField(max_length=255, verbose_name='Название')
    about_page = models.TextField(verbose_name="Страница 'О нас'", null=True, blank=True)

    class Meta:
        verbose_name = 'Site Text'
        verbose_name_plural = 'Site Text'

    def __str__(self):
        return self.title
