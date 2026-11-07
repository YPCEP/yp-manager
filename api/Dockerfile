FROM python:3.12.13-slim
LABEL authors="YPCEP"

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY ./ .

ENV DEV_DB="false"
ENV WORKERS=4

# Run as an unprivileged user instead of root.
RUN useradd --create-home appuser
USER appuser

# The API exposes a health endpoint for liveness checks.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:80/health').read()" || exit 1

CMD ["/bin/bash", "./start.sh"]