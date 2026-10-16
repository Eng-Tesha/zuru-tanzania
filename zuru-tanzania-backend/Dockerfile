# syntax=docker/dockerfile:1
# Node 22 LTS matches the `engines` field in package.json.

FROM node:22-bookworm-slim AS base
WORKDIR /app
ENV NODE_ENV=production

# Dependencies are installed in their own layer so a source-only change does not
# invalidate the (slow) npm install layer.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src

# Uploads are written here; mount a volume so images survive a container replace.
RUN mkdir -p /app/uploads && chown -R node:node /app

# Never run as root: a compromised request handler should not own the filesystem.
USER node

EXPOSE 4000

# Migrate on boot so a fresh volume self-heals. The migration runner takes a lock
# via schema_migrations, so concurrent replicas converge on the same schema.
CMD ["node", "src/server.js"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
