# syntax=docker/dockerfile:1
# Builds both apps (public site + admin CMS) and serves them with Nginx, which also proxies /api.

FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Public site origin, baked into the admin bundle for "view on site" links.
ARG VITE_PUBLIC_SITE_URL
ENV VITE_PUBLIC_SITE_URL=${VITE_PUBLIC_SITE_URL}
RUN npm run build

FROM nginx:1.27-alpine
COPY --from=build /app/dist/public /usr/share/nginx/public
COPY --from=build /app/dist/admin /usr/share/nginx/admin
# The official image renders the *.template files in NGINX_ENVSUBST_TEMPLATE_DIR with environment
# variables at start. standalone: this Nginx terminates TLS on 80/443. behind-proxy: plain HTTP
# behind a reverse proxy on the host (docker-compose.behind-proxy.yml).
COPY nginx/templates/ /etc/nginx/templates/
ENV NGINX_ENVSUBST_TEMPLATE_DIR=/etc/nginx/templates/standalone
COPY nginx/snippets/ /etc/nginx/snippets/
COPY --chmod=755 nginx/entrypoint/ /docker-entrypoint.d/
RUN rm -f /etc/nginx/conf.d/default.conf
