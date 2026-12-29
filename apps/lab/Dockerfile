# Build from the repository root: docker build -f apps/lab/Dockerfile .
FROM node:22-alpine AS dependencies
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/lab/package.json apps/lab/
COPY apps/writeup/package.json apps/writeup/
COPY packages/ui/package.json packages/ui/
RUN npm ci

FROM dependencies AS builder
COPY packages/ui packages/ui
COPY apps/lab apps/lab
# NEXT_PUBLIC_ values are inlined at build time, so they are build arguments.
ARG NEXT_PUBLIC_API_BASE=""
ARG NEXT_PUBLIC_WRITEUP_URL=""
ENV NEXT_OUTPUT=standalone \
    NEXT_PUBLIC_API_BASE=$NEXT_PUBLIC_API_BASE \
    NEXT_PUBLIC_WRITEUP_URL=$NEXT_PUBLIC_WRITEUP_URL
RUN npm run build -w @ccl/lab

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /repo/apps/lab/.next/standalone ./
COPY --from=builder /repo/apps/lab/.next/static ./apps/lab/.next/static
EXPOSE 3000
CMD ["node", "apps/lab/server.js"]
