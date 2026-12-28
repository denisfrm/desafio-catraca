FROM node:24-alpine AS base
WORKDIR /app
RUN chown node:node /app
USER node
COPY --chown=node:node package.json package-lock.json ./

FROM base AS gates
RUN npm ci --no-audit --no-fund
COPY --chown=node:node . .

FROM base AS app
ENV NODE_ENV=production
RUN npm ci --omit=dev --no-audit --no-fund
COPY --chown=node:node migrations ./migrations
COPY --chown=node:node src ./src
EXPOSE 3000
CMD ["node", "src/server.ts"]
