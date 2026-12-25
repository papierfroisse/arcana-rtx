# Build the static browser application; the VPS does not perform 3D rendering.
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run validate:decks && npm run build:deploy

FROM nginx:stable-alpine
COPY nginx.squiky.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/ /usr/share/nginx/html/
EXPOSE 80
