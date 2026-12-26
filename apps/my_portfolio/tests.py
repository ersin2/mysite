from io import BytesIO

import pytest
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image

from apps.core import images
from apps.my_portfolio.models import PortfolioProject


def picture(kind='PNG', size=(40, 30), **options):
    data = BytesIO()
    Image.new('RGB', size, 'navy').save(data, kind, **options)
    return data.getvalue()


def upload(data, name='photo.png'):
    return images.SafeImageField().clean(SimpleUploadedFile(name, data, 'image/png'))


class TestUpload:

    @pytest.mark.parametrize('kind', ['PNG', 'JPEG', 'WEBP'])
    def test_a_real_picture_is_saved_again_as_webp(self, kind):
        clean = upload(picture(kind))
        assert Image.open(clean).format == 'WEBP'

    def test_the_visitor_does_not_choose_the_file_name(self):
        assert upload(picture(), '../../shell.php.png').name.count('.') == 1

    def test_hidden_data_is_removed(self):
        exif = Image.Exif()
        exif[0x010E] = 'secret place'
        data = picture('JPEG', exif=exif) + b'<script>alert(1)</script>'
        clean = upload(data).read()
        assert b'secret place' not in clean and b'<script>' not in clean

    @pytest.mark.parametrize('data', [
        b'<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>',
        b'<?php system($_GET["c"]); ?>',
        b'GIF89a' + b'\x00' * 40,
        picture('TIFF'),
        picture('PNG')[:60],
    ], ids=['svg', 'php', 'gif', 'tiff', 'cut off'])
    def test_anything_else_is_refused(self, data):
        with pytest.raises(ValidationError):
            upload(data)

    def test_a_picture_that_unpacks_to_a_giant_is_refused(self):
        """It weighs little as a file and would fill the memory once opened."""
        with pytest.raises(ValidationError, match='мегапикселей'):
            upload(picture(size=(6000, 6000)))

    def test_a_heavy_file_is_refused(self, monkeypatch):
        monkeypatch.setattr(images, 'MAX_BYTES', 50)
        with pytest.raises(ValidationError, match='МБ'):
            upload(picture())


@pytest.mark.django_db
class TestApi:

    def test_lists_projects_as_json(self, client):
        PortfolioProject.objects.create(title='One', description='Text', tech_tags='Python')
        response = client.get('/api/projects/', headers={'Accept': 'text/html'})
        assert response['Content-Type'] == 'application/json'
        assert response.json()['results'][0]['title'] == 'One'

    @pytest.mark.parametrize('method', ['post', 'put', 'patch', 'delete'])
    def test_cannot_change_anything(self, client, method):
        project = PortfolioProject.objects.create(title='One', description='Text', tech_tags='Python')
        for address in ('/api/projects/', f'/api/projects/{project.pk}/'):
            assert getattr(client, method)(address, '{}', content_type='application/json').status_code == 405

    def test_has_a_limit(self, client):
        codes = [client.get('/api/projects/').status_code for _ in range(61)]
        assert codes[59:] == [200, 429]
