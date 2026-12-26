FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1

WORKDIR /app

# --require-hashes refuses a package whose file differs from the one we checked.
COPY requirements/base.txt requirements/base.txt
RUN pip install --require-hashes -r requirements/base.txt

COPY apps apps
COPY mysite mysite
COPY static static
COPY template template
COPY manage.py gunicorn.conf.py entrypoint.sh ./

# Hashed and compressed copies of the static files are part of the image.
# These settings know the static files and nothing else, so no secret is needed.
RUN DJANGO_SETTINGS_MODULE=mysite.settings.build python manage.py collectstatic --noinput

# The app runs as a user that owns nothing except the folder for uploads.
RUN useradd --system --uid 10001 --no-create-home app && install -d -o app /uploads
USER app

ENV DJANGO_SETTINGS_MODULE=mysite.settings.prod MEDIA_ROOT=/uploads
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s \
    CMD ["python", "-c", "import socket; socket.create_connection(('127.0.0.1', 8000), 2)"]
ENTRYPOINT ["sh", "/app/entrypoint.sh"]
