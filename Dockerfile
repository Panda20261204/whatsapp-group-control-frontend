FROM node:18-alpine AS builder

WORKDIR /app

ARG VITE_API_BASE_URL=/api
ARG VITE_BUILD_ID=local
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_BUILD_ID=$VITE_BUILD_ID

COPY package*.json ./
RUN npm install

COPY . .
RUN npm run build
RUN printf '{"buildId":"%s"}\n' "$VITE_BUILD_ID" > /app/dist/build-info.json

FROM nginx:alpine

COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
