# Build context là thư mục gốc, vì lockfile dùng chung cho cả workspace
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
COPY ai-engine/package.json ai-engine/
RUN npm ci --workspace frontend --workspace ai-engine
COPY ai-engine ai-engine
# Tải model ở bước riêng để dùng lại cache khi chỉ sửa giao diện
RUN npm run fetch-models --workspace ai-engine
COPY frontend frontend
RUN npm run build --workspace frontend

FROM nginx:stable-alpine
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/frontend/dist /usr/share/nginx/html
