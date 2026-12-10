FROM node:20-slim AS builder
WORKDIR /app

COPY package*.json ./
COPY client/package*.json ./client/
COPY server/package*.json ./server/

RUN npm ci && npm --prefix client ci && npm --prefix server ci

COPY . .
RUN npm --prefix client run build && npm --prefix server run build

FROM node:20-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8080

COPY --from=builder /app/server/package*.json ./server/
COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/client/dist ./client/dist

RUN npm --prefix server ci --omit=dev

EXPOSE 8080
CMD ["node", "server/dist/index.js"]
