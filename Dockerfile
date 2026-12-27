FROM node:24-alpine

WORKDIR /app
COPY package.json server.js cluster.js ./
COPY lib ./lib
COPY scripts ./scripts
COPY css ./css
COPY js ./js
COPY assets ./assets
COPY *.html ./

RUN mkdir -p /app/data /app/uploads /app/backups && addgroup -S sunwai && adduser -S sunwai -G sunwai && chown -R sunwai:sunwai /app
USER sunwai

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server.js"]
