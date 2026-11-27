FROM node:22-alpine
WORKDIR /app

RUN addgroup -S appgroup && adduser -S appuser -G appgroup \
    && mkdir -p /app/logs/chat-server \
    && chown -R appuser:appgroup /app

USER appuser

COPY --chown=appuser:appgroup package*.json ./
RUN HOME=/tmp npm ci --omit=dev && rm -rf /tmp/.npm

COPY --chown=appuser:appgroup . .

EXPOSE 3001
CMD ["node", "index.js"]
