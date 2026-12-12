# syntax=docker/dockerfile:1

# Backend: FastAPI + uvicorn. Build context is the repo root.
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /srv

# Dependencies first, so editing app code doesn't invalidate the install layer.
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# The app imports its own packages at top level (`from routers import ...`),
# so app/'s *contents* become the working directory rather than a package
# nested under it.
COPY app/ ./

RUN useradd --create-home --uid 10001 appuser && chown -R appuser:appuser /srv
USER appuser

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
