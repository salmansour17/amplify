# The API and the worker, from one image build (P0-19). Fly.io builds it from infra/fly/*.toml:
#   fly deploy --config infra/fly/api.toml     (target api)
#   fly deploy --config infra/fly/worker.toml  (target worker)
# The web app is not in it: it is a static bundle on Cloudflare Pages.

FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY . .
# npm ci also generates the Prisma client (postinstall). Then the server code is compiled and
# the development packages removed, so the runtime image carries only what runs.
RUN npm ci --no-audit --no-fund \
  && npx tsc -b tsconfig.build.json \
  && npm prune --omit=dev --no-audit --no-fund

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages ./packages
COPY --from=build /app/apps/api ./apps/api
COPY --from=build /app/apps/worker ./apps/worker
USER node

FROM runtime AS worker
CMD ["node", "--import", "./apps/worker/dist/instrument.js", "apps/worker/dist/main.js"]

FROM runtime AS api
EXPOSE 3000
CMD ["node", "--import", "./apps/api/dist/instrument.js", "apps/api/dist/main.js"]
