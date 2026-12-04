# The build output is plain JavaScript, so it is built once on the native platform.
FROM --platform=$BUILDPLATFORM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:26-alpine
LABEL org.opencontainers.image.source=https://github.com/dimamadalin11-cmyk/car-logbook
WORKDIR /app
ENV NODE_ENV=production PORT=8484 DATA_DIR=/data STATIC_DIR=/app/dist
COPY package.json ./
COPY --from=build /app/dist ./dist
COPY --from=build /app/src ./src
RUN mkdir /data && chown node:node /data
USER node
EXPOSE 8484
CMD ["node", "src/server/main.ts"]
