FROM nginx:alpine
LABEL authors="YPCEP"

WORKDIR /app

ENV HOST=default_server
ENV RESOLVER_HOST=127.0.0.11
ENV RESOLVER_IPV6=off

COPY ./nginx /etc/nginx