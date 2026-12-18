FROM node:24-alpine AS runtime

ENV NODE_ENV=production

WORKDIR /app

COPY backend/package.json backend/package-lock.json ./backend/
COPY database/package.json database/package-lock.json ./database/
RUN cd /app/backend && npm ci --omit=dev \
    && cd /app/database && npm ci --omit=dev

COPY --chown=node:node backend ./backend
COPY --chown=node:node database ./database
COPY --chown=node:node shared ./shared

WORKDIR /app/backend

USER node

EXPOSE 4175

CMD ["node", "src/server.js"]
