FROM mcr.microsoft.com/playwright:v1.61.0-noble
LABEL authors="YPCEP"

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY ./ .

CMD ["npx", "playwright", "test"]
