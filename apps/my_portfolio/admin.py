from django import forms
from django.contrib import admin

from apps.core.images import SafeImageField
from apps.my_portfolio.models import PortfolioProject


class PortfolioProjectForm(forms.ModelForm):
    image = SafeImageField(required=False)

    class Meta:
        model = PortfolioProject
        fields = ['title', 'description', 'tech_tags', 'image', 'github_url', 'live_url']


@admin.register(PortfolioProject)
class PortfolioProjectAdmin(admin.ModelAdmin):
    form = PortfolioProjectForm
    list_display = ('title', 'tech_tags', 'created_at')
    search_fields = ('title', 'description', 'tech_tags')
