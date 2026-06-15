# ============================================================================
# Auth Server Dockerfile
# Multi-stage build for production
# ============================================================================

FROM node:22-alpine AS base

# Install dependencies only when needed
FROM base AS deps
WORKDIR /app

# Copy workspace root and shared-types
COPY package*.json ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY apps/auth-server/package.json ./apps/auth-server/

# Install dependencies
RUN npm ci --workspace=apps/auth-server --workspace=packages/shared-types

# ============================================================================
# Builder stage
# ============================================================================
FROM base AS builder
WORKDIR /app

# Copy dependencies
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/packages/shared-types/node_modules ./packages/shared-types/node_modules
COPY --from=deps /app/apps/auth-server/node_modules ./apps/auth-server/node_modules

# Copy source code
COPY tsconfig.base.json ./
COPY packages/shared-types ./packages/shared-types
COPY apps/auth-server ./apps/auth-server

# Build shared-types first
WORKDIR /app/packages/shared-types
RUN npm run build

# Build auth-server
WORKDIR /app/apps/auth-server
RUN npx prisma generate
RUN npm run build

# ============================================================================
# Production stage
# ============================================================================
FROM base AS runner
WORKDIR /app

# Create non-root user
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 authserver

# Copy built application
COPY --from=builder --chown=authserver:nodejs /app/apps/auth-server/dist ./dist
COPY --from=builder --chown=authserver:nodejs /app/apps/auth-server/node_modules ./node_modules
COPY --from=builder --chown=authserver:nodejs /app/apps/auth-server/prisma ./prisma
COPY --from=builder --chown=authserver:nodejs /app/apps/auth-server/package.json ./

# Create keys directory
RUN mkdir -p keys && chown authserver:nodejs keys

USER authserver

EXPOSE 3001

ENV NODE_ENV=production
ENV PORT=3001

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3001/health', (r) => {r.statusCode === 200 ? process.exit(0) : process.exit(1)})"

CMD ["node", "dist/index.js"]
