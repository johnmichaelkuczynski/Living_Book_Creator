FROM node:22-bookworm-slim AS base
RUN npm install -g npm@11 \
    && apt-get update \
    && apt-get install -y --no-install-recommends antiword ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app

FROM base AS build
# Native modules (including bcrypt) can compile on linux/arm64 if no prebuild is available.
RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json .npmrc ./
# This is the only project dependency installation in the image.
RUN npm ci --include=dev --no-audit --no-fund
COPY . .
RUN npm run check && npm run build

FROM base AS production
ENV NODE_ENV=production PORT=5000
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/package.json /app/package-lock.json ./
COPY --from=build --chown=node:node /app/schema.sql ./schema.sql
COPY --from=build --chown=node:node /app/scripts/bootstrap-db.mjs /app/scripts/docker-entrypoint.sh ./scripts/
RUN mkdir -p uploads downloads outputs \
    && chown -R node:node uploads downloads outputs
USER node
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=25s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/bin/sh", "scripts/docker-entrypoint.sh"]
CMD ["npm", "start"]
