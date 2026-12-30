FROM node:22-alpine AS build
ARG APP
WORKDIR /app
COPY apps/${APP}/package.json apps/${APP}/package-lock.json ./
RUN npm ci
COPY apps/${APP}/ ./
RUN npm run build && npm prune --omit=dev
FROM node:22-alpine AS publisher
RUN apk add --no-cache ffmpeg
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
USER node
ENTRYPOINT ["node","dist/publish.js"]

FROM build AS packaged
ARG OMIT_DEMO=0
COPY apps/web/public/catalog.json ./
RUN if [ "$OMIT_DEMO" = 1 ]; then \
      mv catalog.json /tmp/catalog.json; \
      if [ "$APP" = web ]; then \
        mv public /tmp/demo && mkdir public && cp /tmp/demo/*.js /tmp/demo/site.css public/; \
      fi; \
    fi

FROM node:22-alpine AS runtime
RUN mkdir -p /keys/aniwhere_backup /keys/aniwhere_app /keys/aniwhere_publish && chown -R node:node /keys
WORKDIR /app
COPY --from=packaged --chown=node:node /app ./
USER node
CMD ["npm","start"]
