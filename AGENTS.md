# E-Commerce Platform — AI Agent Instructions

## What This Project Is

A microservices-based e-commerce platform. Monorepo with four services behind an Nginx reverse proxy: Gateway, Main Server, Chat Server, and Client.

## Read This Before Doing Anything

| Topic                        | File                                  |
|------------------------------|---------------------------------------|
| System design & service map  | [docs/architecture.md](./docs/architecture.md) |
| Coding conventions & testing | [docs/development.md](./docs/development.md)   |
| Code patterns & examples     | [docs/code-patterns.md](./docs/code-patterns.md) |
| Security rules & auth flow   | [docs/security.md](./docs/security.md)         |
| Docker, env vars, CI/CD      | [docs/deployment.md](./docs/deployment.md)     |
| API contract & response shape| [docs/api.md](./docs/api.md)                   |
| Hot-reload config guide      | [docs/hot-reload.md](./docs/hot-reload.md)     |
| Read replicas setup          | [docs/read-replicas.md](./docs/read-replicas.md) |
| SSL/TLS certificate setup    | [docs/ssl.md](./docs/ssl.md)                     |
| Data model, invariants, Redis keys | [docs/data-model.md](./docs/data-model.md) |
| Operations runbook / incidents | [docs/runbook.md](./docs/runbook.md) |
| Personal data & retention    | [docs/privacy-data.md](./docs/privacy-data.md) |
| End-user guide (by role)     | [docs/user-guide.md](./docs/user-guide.md) |
| Security testing (SAST/SCA/DAST) | [docs/security-testing.md](./docs/security-testing.md) |
| Load testing (k6)            | [docs/load-testing.md](./docs/load-testing.md) |

## Architecture Decisions (Why things are the way they are)

| Decision                             | File                                                         |
|--------------------------------------|--------------------------------------------------------------|
| Why 4 microservices                  | [docs/decisions/001-microservices.md](./docs/decisions/001-microservices.md) |
| Why JWT is validated at Gateway only | [docs/decisions/002-jwt-gateway-auth.md](./docs/decisions/002-jwt-gateway-auth.md) |
| Why Redis cache + dual eviction      | [docs/decisions/003-redis-caching.md](./docs/decisions/003-redis-caching.md) |
| Why no message queue for chat        | [docs/decisions/004-websocket-no-mq.md](./docs/decisions/004-websocket-no-mq.md) |
| Why React Query pages[0] = newest    | [docs/decisions/005-react-query-cache.md](./docs/decisions/005-react-query-cache.md) |
| Why polyglot fallbacks on Redis down | [docs/decisions/006-resilience-and-fallbacks.md](./docs/decisions/006-resilience-and-fallbacks.md) |
| Why chat writes use HTTP REST        | [docs/decisions/007-chat-send-over-http.md](./docs/decisions/007-chat-send-over-http.md) |

## Services at a Glance

| Service       | Language / Framework    | Port | Directory    |
|---------------|-------------------------|------|--------------|
| Gateway       | Java / Spring Cloud     | 8080 | `gateway/`   |
| Main Server   | Java / Spring Boot 4.1.3| 8081 | `server/`    |
| Chat Server   | Node.js / Socket.IO     | 3001 | `server_chat/`|
| Client        | React 18 / Vite / Nginx | 80   | `client/`    |
| Nginx Proxy   | Nginx Alpine            | 80 (APP_PORT) | root (`nginx-proxy.conf`) |

## CI/CD Workflows & Pre-Push Parity

| Workflow | Trigger | What It Checks |
|---|---|---|
| `.github/workflows/ci.yml` | Push to `main`, `master`, `develop`; PR to `main`, `master` (+ `workflow_dispatch` `e2e-smoke`) | `server-build` / `gateway-build` (`./gradlew build`), `client-build` (`npm ci --legacy-peer-deps`, `lint`, `test`, `build`), `chat-server-build` (`lint:security`, `test`), `sast-java` (`spotbugsMain`), `sca-npm` (`npm audit --audit-level=high`), `secret-scan` (Gitleaks full history), `trivy-scan` (FS + `tests/e2e`), `docker-build` (`docker compose build` + container Trivy on 4 app images), `ci-passed` |
| `.github/workflows/sca-java.yml` | Weekly Mon 06:00 UTC + manual | OWASP Dependency-Check for `server` and `gateway` |
| `.github/workflows/dast-zap.yml` | Weekly Mon 03:00 UTC + manual | Compose boot (`dev` mode) + OWASP ZAP baseline and OpenAPI scans against `https://localhost` |

## Non-Negotiable Rules (Quick Reference)

1. **All traffic goes through the Nginx reverse proxy, then the Gateway.** The proxy routes `/api/*` and `/socket.io/*` to the Gateway and `/*` to the Client. Individual services do not handle CORS (CORS is eliminated by same-origin routing). JWT is validated at the Gateway for routing/rate-limiting *and* again in the Main Server's own `AuthenticationFilter` to populate the Spring Security context (`@AuthenticationPrincipal`).
2. **Every HTTP response is `ApiResponse<T>`** — never a raw entity or plain string.
3. **All timestamps are `java.time.Instant`** (UTC ISO-8601). Never `LocalDateTime`.
4. **All cache names come from `CacheConstants.java`** — no magic strings.
5. **No `console.log` in Node.js** — use `logger.js`.
6. **No env var defaults in config files** — write `${VAR}`, not `${VAR:default}`.
7. **DTOs only** — never expose JPA entities directly in API responses.
8. **Migrations via Flyway (server) / Sequelize CLI (chat-server)** — never modify model files without a migration.
9. **`@Transactional` on every state-changing service method** (Spring).
10. **WebSocket auth** — every socket connection must pass through `socketAuthMiddleware` before joining any room.
11. **Keep CI/CD in sync with code changes.** Before finishing or proposing commits/pushes, follow [the `verify` skill](./.agents/skills/verify/SKILL.md) and [the `review` skill](./.agents/skills/review/SKILL.md): mirror every new `${VAR}` (including Spring YAML & `config/*.properties` keys), `VITE_*` build arg (`client/Dockerfile` + `docker-compose.yml`), dependency & lockfile update (`package-lock.json` for `npm ci`), port, route, or healthcheck/edge change in `docker-compose.yml`, `.github/workflows/ci.yml` (`docker-build` and `e2e-smoke`, with `>= 32`-char secret stubs for service boot), `.github/workflows/dast-zap.yml`, `scripts/smoke-test.sh`, and `docs/deployment.md`; never commit temporary secrets/tokens in un-squashed commits (Gitleaks runs with `fetch-depth: 0`); and verify local CI-equivalent checks (SpotBugs `HIGH`, ESLint `--max-warnings 0` / `--report-unused-disable-directives`, `npm audit --audit-level=high`, Trivy/workflow YAML syntax, and Section 5 parity checks) pass.
