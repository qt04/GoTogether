# Cài full deps (dev) để build
FROM node:20-alpine AS deps
WORKDIR /app
ENV HUSKY=0 \
    npm_config_loglevel=warn
COPY package.json package-lock.json* ./
RUN npm ci --no-audit --no-fund

# Build app
FROM node:20-alpine AS builder
WORKDIR /app
ENV HUSKY=0 \
    npm_config_loglevel=warn
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# Cài prod deps, không chạy lifecycle scripts (bỏ qua husky/prepare)
FROM node:20-alpine AS prod-deps
WORKDIR /app
ENV HUSKY=0 \
    npm_config_loglevel=warn
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund

# Runtime image
FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production \
    HUSKY=0 \
    npm_config_loglevel=warn
COPY --from=builder   /app/dist         ./dist
COPY --from=prod-deps /app/node_modules ./node_modules
COPY package.json ./
EXPOSE 3000
CMD ["node", "dist/main.js"]
