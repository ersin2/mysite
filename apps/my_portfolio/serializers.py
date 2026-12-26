from rest_framework.serializers import ModelSerializer

from apps.my_portfolio.models import PortfolioProject


class PortfolioProjectSerializer(ModelSerializer):
    class Meta:
        model = PortfolioProject
        fields = ['id', 'title', 'description', 'image', 'tech_tags', 'github_url', 'live_url', 'created_at']
