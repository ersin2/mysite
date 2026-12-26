#!/bin/sh
# Stop at the first error, so the site never starts on a half-updated database.
set -eu

python manage.py migrate --noinput
exec gunicorn mysite.wsgi:application
