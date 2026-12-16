# Build context là thư mục gốc, vì lockfile dùng chung cho cả workspace
FROM node:24-alpine AS base
# Prisma engine cần OpenSSL
RUN apk add --no-cache openssl
WORKDIR /app

FROM base AS build
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
COPY ai-engine/package.json ai-engine/
RUN npm ci --workspace backend
COPY backend backend
RUN npm run db:generate --workspace backend && npm run build --workspace backend && npm prune --omit=dev

FROM base
ENV NODE_ENV=production
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/backend backend
WORKDIR /app/backend
USER node
CMD ["node", "dist/server.js"]
