# ---- Dependencies ----
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci || npm install

# ---- Builder ----
FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# Cap the build's heap so `next build` doesn't get OOM-killed on small servers.
# Tuned for a ~1GB RAM box relying on swap: keep the heap below RAM so V8 GCs
# instead of ballooning, and let swap absorb the rest.
ENV NODE_OPTIONS=--max-old-space-size=768
RUN npm run build

# ---- Runner ----
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
# Limit Node heap to keep memory small (~300MB target)
ENV NODE_OPTIONS=--max-old-space-size=256

RUN addgroup -S nodejs && adduser -S nextjs -G nodejs

# standalone output includes only needed files
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
