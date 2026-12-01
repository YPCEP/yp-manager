FROM python:3.12.13-alpine AS builder
LABEL authors="YPCEP"

WORKDIR /app

COPY ./docs/requirements.txt ./docs/requirements.txt
RUN pip install -r docs/requirements.txt

COPY ./docs ./docs

RUN sphinx-build docs/source -b dirhtml _build

# Host files.

FROM nginx:alpine

WORKDIR /app

COPY --from=builder /app/_build /usr/share/nginx/html