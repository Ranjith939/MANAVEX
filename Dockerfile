FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .
# collectstatic needs a SECRET_KEY to import settings; the real one comes from the environment at runtime.
RUN SECRET_KEY=build-only python manage.py collectstatic --noinput

RUN useradd --create-home app && chown -R app /app
USER app
EXPOSE 8000
# Migrate on start (SQLite file or DATABASE_URL), then serve.
CMD ["sh", "-c", "python manage.py migrate --noinput && gunicorn manavex.wsgi:application --bind 0.0.0.0:8000 --workers 2 --threads 4 --timeout 60"]
