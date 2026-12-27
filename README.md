# Personal site of Ersin Uraiymov

A one-page portfolio built with Django: projects, experience and a contact form.

![The first screen: the S in ERSIN is a snake](static/img/og-preview.jpg)

## What it does

- Shows projects one at a time. Eight are in `apps/my_portfolio/content.py`, and more can be added in the admin.
- Saves contact form messages to the database, where they appear in the admin. It can also send an email about each one.
- Serves the projects from the admin as read-only JSON at `/api/projects/`.

The front end has no framework and loads nothing from other sites. `static/js/face.js` draws the snake on the first screen. `static/js/scene.js` draws the one on the page, the lines and the dust. `static/js/page.js` runs the headline, the projects, the calculator and the form.

## Run it locally

Needs Python 3.12 or newer.

```bash
python -m venv venv
source venv/bin/activate        # Windows: .\venv\Scripts\Activate.ps1
pip install -r requirements/dev.txt
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

Open <http://127.0.0.1:8000/>. The admin is at `/admin/`.

## Where things are

| Folder | What is in it |
| --- | --- |
| `mysite/settings` | `base.py` holds shared settings, `dev.py` is for a laptop, `prod.py` is for a server |
| `apps/core` | Security headers, rate limits, admin sign-in, picture checks |
| `apps/intro` | The home page |
| `apps/contact` | The contact form and its messages |
| `apps/my_portfolio` | Projects and the JSON address |

## Edit the content

- **Projects:** add a Portfolio Project in the admin. The first line of the description is the summary, and every further line becomes a bullet point. A project with the title of a built-in one replaces it.
- **Email and links:** add a Site Contact Info record. An email address or an Instagram link in this record replaces the one in `template/index.html`.
- **Experience and skills:** edit `template/index.html`.

## Test it

```bash
pytest
bandit -r apps mysite -x '*/tests.py'
pip-audit --require-hashes -r requirements/base.txt
```

GitHub Actions runs these on every push to `main`, on every pull request and every Monday.

## Update the packages

Edit `requirements/base.in` or `dev.in`, then build the lists with exact versions and file hashes:

```bash
uv pip compile --upgrade --universal --python-version 3.12 --generate-hashes requirements/base.in -o requirements/base.txt
uv pip compile --upgrade --universal --python-version 3.12 --generate-hashes requirements/dev.in -o requirements/dev.txt
```

## Deploy it

### As plain files

This copy has no admin and no contact form, so it needs no server, no database and no secret. Any static host can serve it.

| Setting of the host | Value |
| --- | --- |
| Build command | `pip install --require-hashes -r requirements/base.txt && python manage.py build_site --settings mysite.settings.pages` |
| Output folder | `public` |
| `SITE_URL` | Only for your own domain, for example `https://example.com`. Cloudflare Pages and Render tell the build their own address. |

`_headers` in the output holds the browser rules. Cloudflare Pages applies it by itself. On Render the same headers go into the settings of the site.

To see the copy on your computer: `python manage.py build_site --settings mysite.settings.pages --url https://example.com`, then `python -m http.server --directory public`.

### With the admin and the form

`docker-compose.yml` starts everything a server needs: Caddy with an HTTPS certificate, the site, PostgreSQL and Redis. Only Caddy is open to the internet.

1. Point the domain at the server.
2. Copy `.env.example` to `.env` and fill it in. The site refuses to start with a missing or weak secret.
3. Start it: `docker compose up -d --build`.
4. Create the admin account: `docker compose exec web python manage.py createsuperuser`.
5. Connect your phone to it: `docker compose exec web python manage.py setup_admin_code YOUR_NAME`. The admin asks for the password and the code from the phone.

The site always asks browsers to use HTTPS for its own domain. `HSTS_ALL_SUBDOMAINS=1` extends this to every subdomain and allows preloading, which is a list built into browsers.
Turn it on only when every subdomain has HTTPS for good: getting off that list takes months.

To save a copy of the database: `docker compose exec -T db pg_dump -U portfolio portfolio > backup.sql`.

Secrets from old commits of this repository are public. Never use them on a server.

## How it is protected

- **Browser rules:** a Content Security Policy without exceptions for inline code, HTTPS only, no embedding in other sites.
- **Contact form:** three messages an hour from one visitor. After 100 in one day new ones are still saved, but marked as held and sent without an email, so nobody can close the form for others. A hidden field for spam programs, protection from forged requests.
- **Admin:** a private address, a phone code, Argon2 passwords, a 15-minute stop after five failures.
- **Uploads:** only JPEG, PNG and WebP. Each picture is saved again, so hidden data and location are gone.
- **Server:** the app runs without root on a read-only disk. The database and Redis can't be reached from outside.

## Licences

The fonts in `static/fonts` are under the SIL Open Font License. Their licence texts are in the same folder.
