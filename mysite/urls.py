from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from django.views.generic import TemplateView
from rest_framework.routers import SimpleRouter

from apps.contact.views import send_message
from apps.intro.views import index
from apps.my_portfolio.api_views import PortfolioProjectViewSet

router = SimpleRouter()
router.register('projects', PortfolioProjectViewSet)

urlpatterns = [
    path('', index, name='index'),
    path('contact/send/', send_message, name='send_message'),
    path('api/', include(router.urls)),
    path('robots.txt', TemplateView.as_view(template_name='robots.txt', content_type='text/plain')),
    path(settings.ADMIN_PATH, admin.site.urls),
]

# On a server the proxy serves uploaded files. static() adds nothing without DEBUG.
urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
