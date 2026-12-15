FROM node:22.14.0-alpine3.21 AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_SENTRY_DSN=""
ARG VITE_APP_VERSION="development"
ENV VITE_SENTRY_DSN=${VITE_SENTRY_DSN}
ENV VITE_APP_VERSION=${VITE_APP_VERSION}
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.27.5-alpine

COPY --from=build --chown=nginx:nginx /app/dist /usr/share/nginx/html
COPY --chown=nginx:nginx nginx.conf /etc/nginx/conf.d/default.conf
COPY --chown=nginx:nginx nginx-security-headers.conf /etc/nginx/snippets/otabill-security-headers.conf
COPY --chown=nginx:nginx nginx-real-ip.conf /etc/nginx/snippets/otabill-real-ip.conf
COPY --chown=nginx:nginx nginx-proxy-headers.conf /etc/nginx/snippets/otabill-proxy-headers.conf

USER nginx
EXPOSE 8080
