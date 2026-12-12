import os

# Set ENVIRONMENT=production on any real deployment. It makes the app refuse to start without a
# strong JWT_SECRET_KEY and hides the API docs, which would otherwise list every endpoint.
PRODUCTION = os.environ.get("ENVIRONMENT") == "production"
