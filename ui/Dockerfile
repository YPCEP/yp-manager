FROM node:26-alpine
LABEL authors="YPCEP"

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY ./ .

ARG NEXT_PUBLIC_POSTHOG_KEY
ARG NEXT_PUBLIC_POSTHOG_HOST
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_EMAIL_DOMAIN

RUN npm run codegen
RUN npm run build

CMD ["npm", "run", "start"]
