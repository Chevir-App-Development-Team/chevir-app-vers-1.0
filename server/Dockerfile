# Chevir yükləmə servisi (Cloud Run). Qurmaq və yerləşdirmək: docs/UPLOAD.md §8.
FROM node:24-slim

ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

COPY src ./src

# root olmayan istifadəçi (node:24-slim-də hazır "node" istifadəçisi var)
USER node
EXPOSE 8080
CMD ["node", "src/index.js"]
