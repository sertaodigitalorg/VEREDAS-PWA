FROM node:20-alpine AS builder
ARG APP_NAME
ARG BASE_HREF=/
WORKDIR /app

COPY package*.json ./
COPY angular.json ./
COPY tsconfig.json ./
COPY projects ./projects

RUN npm ci
RUN npx ng build ${APP_NAME} --configuration production --base-href "${BASE_HREF}"
ARG PORTAL_ROLE=supervisor
RUN if [ "$APP_NAME" = pwa-monitor ] && [ "$PORTAL_ROLE" = manager ]; then \
      sed -i 's/PWA Supervisor/VEREDAS Gestor/g; s/content="Supervisor"/content="Gestor"/; s/data-portal="supervisor"/data-portal="manager"/' dist/pwa-monitor/browser/index.html && \
      sed -i 's|./pwa-monitor|./pwa-gestor|; s/VEREDAS Supervisor/VEREDAS Gestor/; s/"Supervisor"/"Gestor"/' dist/pwa-monitor/browser/manifest.webmanifest; \
    fi

FROM nginx:1.27-alpine
ARG APP_NAME
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist/${APP_NAME}/browser /usr/share/nginx/html
EXPOSE 80
