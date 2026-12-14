FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
COPY backend/prisma/schema.prisma ./backend/prisma/
RUN npm ci --include=dev
COPY . .
RUN npm run build && mkdir -p /data/uploads && chown -R node:node /data
ENV NODE_ENV=production DATABASE_URL=file:/data/autohub.db UPLOAD_DIR=/data/uploads PORT=4173
USER node
EXPOSE 4173
HEALTHCHECK --interval=30s --timeout=6s --start-period=40s CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node","scripts/start.mjs","--serve"]
