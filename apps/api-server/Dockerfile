# ============================================================================
# API Server Dockerfile
# Multi-stage build for production
# ============================================================================

FROM node:22-alpine AS base

# Install dependencies only when needed
FROM base AS deps
WORKDIR /app

# Copy workspace root and shared-types
COPY package*.json ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY apps/api-server/package.json ./apps/api-server/

# Install dependencies
RUN npm ci --workspace=apps/api-server --workspace=packages/shared-types

# ============================================================================
# Builder stage
# ============================================================================
FROM base AS builder
WORKDIR /app

# Copy dependencies
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/packages/shared-types/node_modules ./packages/shared-types/node_modules
COPY --from=deps /app/apps/api-server/node_modules ./apps/api-server/node_modules

# Copy source code
COPY tsconfig.base.json ./
COPY packages/shared-types ./packages/shared-types
COPY apps/api-server ./apps/api-server

# Build shared-types first
WORKDIR /app/packages/shared-types
RUN npm run build

# Build api-server
WORKDIR /app/apps/api-server
RUN npm run build

# ============================================================================
# Production stage
# ============================================================================
FROM base AS runner
WORKDIR /app

# Create non-root user
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 apiserver

# Copy built application
COPY --from=builder --chown=apiserver:nodejs /app/apps/api-server/dist ./dist
COPY --from=builder --chown=apiserver:nodejs /app/apps/api-server/node_modules ./node_modules
COPY --from=builder --chown=apiserver:nodejs /app/apps/api-server/package.json ./

USER apiserver

EXPOSE 3000

ENV NODE_ENV=production
ENV PORT=3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/health', (r) => {r.statusCode === 200 ? process.exit(0) : process.exit(1)})"

CMD ["node", "dist/index.js"]
