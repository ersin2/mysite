from rest_framework.viewsets import ReadOnlyModelViewSet

from apps.my_portfolio.models import PortfolioProject
from apps.my_portfolio.serializers import PortfolioProjectSerializer


class PortfolioProjectViewSet(ReadOnlyModelViewSet):
    """Projects as JSON. Reading only: there is no way to change data here."""

    queryset = PortfolioProject.objects.all()
    serializer_class = PortfolioProjectSerializer
