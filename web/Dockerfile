# 2kPay website + dashboard (Next.js). Build with the API's internal address baked into the /api/* proxy:
#   docker build --build-arg TWOK_API_ORIGIN=http://api:8000 -t 2kpay-web .
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS build
WORKDIR /app
ARG TWOK_API_ORIGIN=http://api:8000
ENV TWOK_API_ORIGIN=$TWOK_API_ORIGIN NEXT_TELEMETRY_DISABLED=1
# Dashboard menu style: on (liquid glass) or off (previous menu). Read at build time.
ARG NEXT_PUBLIC_LIQUID_GLASS_NAVIGATION_V1=on
ENV NEXT_PUBLIC_LIQUID_GLASS_NAVIGATION_V1=$NEXT_PUBLIC_LIQUID_GLASS_NAVIGATION_V1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build && cp -r public .next/standalone/ && cp -r .next/static .next/standalone/.next/

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
COPY --from=build --chown=node:node /app/.next/standalone ./
USER node
EXPOSE 3000
CMD ["node", "server.js"]
