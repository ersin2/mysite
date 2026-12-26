from django.shortcuts import render
from django.views.decorators.cache import cache_control
from django.views.decorators.http import require_safe

from apps.contact.models import SiteContactInfo
from apps.intro.models import SiteText
from apps.my_portfolio.content import all_projects


# Every visitor gets their own form token, so no shared cache may keep this page.
@require_safe
@cache_control(private=True, no_cache=True)
def index(request):
    return render(request, 'index.html', {
        'site_text': SiteText.objects.last(),
        'contacts': SiteContactInfo.objects.last(),
        'projects': all_projects(),
        'home_url': request.build_absolute_uri('/'),
    })
