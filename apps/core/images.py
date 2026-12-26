"""Uploaded pictures are opened, checked and saved again as WebP.

The saved file holds pixels only: no location data, no hidden script, and a name
that nobody chose. Only three formats are ever opened, which also keeps the rarely
used and more fragile readers in Pillow out of reach.
"""
from io import BytesIO
from uuid import uuid4

from django import forms
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image, ImageOps

FORMATS = ('JPEG', 'PNG', 'WEBP')
MAX_BYTES = 5 * 1024 * 1024
MAX_PIXELS = 25_000_000
MAX_SIDE = 2000


class SafeImageField(forms.ImageField):
    widget = forms.ClearableFileInput(attrs={'accept': 'image/jpeg,image/png,image/webp'})

    def to_python(self, data):
        upload = forms.FileField.to_python(self, data)
        if upload is None:
            return None
        if upload.size > MAX_BYTES:
            raise forms.ValidationError('Картинка больше 5 МБ.')
        try:
            with Image.open(upload, formats=FORMATS) as picture:
                if picture.width * picture.height > MAX_PIXELS:
                    raise forms.ValidationError('Картинка больше 25 мегапикселей.')
                picture = ImageOps.exif_transpose(picture)
                picture = picture.convert('RGBA' if picture.has_transparency_data else 'RGB')
                picture.thumbnail((MAX_SIDE, MAX_SIDE))
                clean = BytesIO()
                picture.save(clean, 'WEBP', quality=86)
        except forms.ValidationError:
            raise
        except Exception as error:  # Pillow raises many types on a broken file.
            raise forms.ValidationError('Это не картинка JPEG, PNG или WebP.') from error
        return SimpleUploadedFile(f'{uuid4().hex}.webp', clean.getvalue(), 'image/webp')
