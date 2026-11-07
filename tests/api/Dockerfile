# Must be run with repo root as working dir.

FROM python:3.12.2-slim
LABEL authors="YPCEP"

WORKDIR /app

COPY ./api/requirements.txt ./api/requirements.txt
COPY ./tests/api/requirements.txt ./tests/api/requirements.txt

RUN --mount=type=cache,target=/root/.cache/pip pip install -r api/requirements.txt -r tests/api/requirements.txt

COPY ./api ./api
COPY ./tests/api ./tests/api

CMD ["/bin/bash", "/app/tests/api/start.sh"]
