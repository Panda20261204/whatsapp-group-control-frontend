FROM node:18-alpine AS builder

WORKDIR /app

ARG VITE_API_BASE_URL=/api
ARG VITE_BUILD_ID
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_BUILD_ID=$VITE_BUILD_ID

COPY package*.json ./
RUN npm install

COPY . .
RUN BUILD_ID="${VITE_BUILD_ID:-$(date +%s)}"; \
    if [ "$BUILD_ID" = "local" ]; then BUILD_ID="$(date +%s)"; fi; \
    VITE_BUILD_ID="$BUILD_ID" npm run build; \
    printf '{"buildId":"%s"}\n' "$BUILD_ID" > /app/dist/build-info.json

FROM nginx:alpine

COPY --from=builder /app/dist /usr/share/nginx/html
RUN mkdir -p /usr/share/nginx/html/updates
COPY nginx.conf /etc/nginx/custom-templates/http.conf.template
COPY nginx-ssl.conf /etc/nginx/custom-templates/https.conf.template
COPY docker/render-nginx-config.sh /docker-entrypoint.d/05-render-nginx-config.sh
RUN chmod +x /docker-entrypoint.d/05-render-nginx-config.sh

EXPOSE 80 443

CMD ["nginx", "-g", "daemon off;"]
