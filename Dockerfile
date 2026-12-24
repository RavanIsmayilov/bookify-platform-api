FROM node:24-alpine AS base
WORKDIR /app
# Prisma selects its query engine from the installed OpenSSL version.
RUN apk add --no-cache openssl

# --- Build stage ---
FROM base AS builder
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci
RUN npx prisma generate
COPY . .
RUN npm run build

# --- Production dependencies stage ---
FROM base AS deps
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci --omit=dev && npx prisma generate

# --- Runtime stage ---
FROM base AS runtime
ENV NODE_ENV=production

# npm is not needed at runtime and only adds packages to patch.
RUN apk upgrade --no-cache \
  && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
    /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /opt/yarn-*

COPY --chown=root:root --from=deps /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY prisma ./prisma
COPY package.json ./

# Numeric UID so Kubernetes can enforce runAsNonRoot.
USER 1000:1000

EXPOSE 3000

CMD ["node", "dist/main.js"]
