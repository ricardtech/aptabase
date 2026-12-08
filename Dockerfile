# Multi-stage Dockerfile oficial para Aptabase v3.1.0 (Bun + Vue 3 SPA + Rust Axum)
FROM oven/bun:alpine AS frontend-builder
WORKDIR /frontend
COPY frontend_vue/package.json frontend_vue/bun.lock* ./
RUN bun install --frozen-lockfile || bun install
COPY frontend_vue/ ./
RUN bun run build

FROM rust:alpine AS rust-builder
RUN apk add --no-cache musl-dev pkgconfig
WORKDIR /backend
COPY backend_rust/Cargo.toml backend_rust/Cargo.lock* ./
COPY backend_rust/src ./src
RUN cargo build --release

FROM alpine:3.21 AS final
RUN apk add --no-cache ca-certificates tzdata curl
WORKDIR /app

COPY --from=rust-builder /backend/target/release/aptabase-backend /app/aptabase-backend
COPY --from=frontend-builder /frontend/dist /app/wwwroot
COPY etc /app/etc

ENV TZ=America/Sao_Paulo
ENV PORT=8080
ENV STATIC_DIR=/app/wwwroot
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8080/health || exit 1

ENTRYPOINT ["/app/aptabase-backend"]
