FROM node:22-alpine AS build
ARG APP
WORKDIR /app
COPY apps/${APP}/package.json ./
RUN npm install
COPY apps/${APP}/ ./
RUN npm run build && npm prune --omit=dev
FROM node:22-alpine
WORKDIR /app
COPY --from=build --chown=node:node /app ./
COPY apps/web/public/catalog.json ./
USER node
CMD ["npm","start"]
