# Development Guide

> For concrete copy-paste code examples and patterns, see [code-patterns.md](./code-patterns.md).

## Local Setup (Without Docker)

```bash
# Main Server (Spring Boot)
cd server && ./gradlew bootRun --args='--spring.profiles.active=dev'

# Gateway (Spring Cloud Gateway)
cd gateway && ./gradlew bootRun --args='--spring.profiles.active=dev'

# Chat Server (Node.js)
cd server_chat && npm install && npm run dev

# Client (React / Vite)
cd client && npm install && npm run dev
```

> The Vite dev server binds to `0.0.0.0` (`server.host: true`) for LAN access and proxies `/api` and `/socket.io` requests to `http://localhost:8080` (the Gateway). This mirrors the Nginx proxy routing used in Docker. See `client/vite.config.js`.

- **Dev profile** uses human-readable colorized console logs and a local Caffeine cache fallback (no Redis required).
- All env vars must be provided — no fallback defaults in `application.yaml`. Use a local `.env` or test `@SpringBootTest(properties = {...})`.

## Testing

```bash
# Server unit + integration tests
cd server && ./gradlew test

# Chat Server tests
cd server_chat && npm test

# Client unit/component tests & lint
cd client && npm test && npm run lint

# E2E + cross-service API security specs (against running Compose stack; default https://localhost:8443)
cd tests/e2e && npm run test:api && npm run test:e2e
```

| Layer        | Tooling                     | Convention                              |
|--------------|-----------------------------|-----------------------------------------|
| Server       | JUnit 5 + Mockito           | BDD naming: `givenX_whenY_thenZ`        |
| Chat Server  | Node test runner (`node:test`) | `tests/` mirroring `src/` (e.g., `tests/service/MessageService.test.js`) |
| Client       | Vitest + Testing Library    | `src/**/*.{test,spec}.{js,jsx}`; strict ESLint (`--max-warnings 0`) |
| E2E          | Playwright (`tests/e2e/`)   | Targets running Nginx/Gateway stack (`E2E_BASE_URL`, optional `E2E_USER_EMAIL` / `E2E_USER_PASSWORD`) |

- **Mandatory** unit tests for all `@Service` logic in the Main Server.
- Never skip tests when changing `@Service` or `@Repository` code.
- For security testing (SAST, SCA, DAST, OWASP ZAP), see [security-testing.md](./security-testing.md).
- For load testing (k6), see [load-testing.md](./load-testing.md).

## Coding Conventions

### All Services
- **No magic strings for cache names** — use `CacheConstants.java` constants only.
- **No `console.log`** in Node.js — use `logger.js` utility exclusively.
- **Env vars** — no hardcoded default fallbacks in config files (e.g., write `${REDIS_PORT}`, not `${REDIS_PORT:6379}`).

### Main Server (Spring Boot)
- Every entity must extend `BaseEntity` (`createdAt`, `updatedAt` as `Instant`).
- Always use `java.time.Instant` for timestamps — never `LocalDateTime`.
  The global `ObjectMapper` registers `JavaTimeModule` with `WRITE_DATES_AS_TIMESTAMPS=false`, so timestamps serialize as UTC ISO-8601 (`yyyy-MM-dd'T'HH:mm:ss.SSS'Z'`).
- Every controller endpoint returns `ApiResponse<T>`.
- Never expose JPA entities directly — use dedicated Request/Response DTOs.
- Apply `@Valid` on all controller method parameters.
- Use `@Transactional` on every state-changing service method.
- Use `@PreAuthorize` with `Permission` enum values for RBAC.
- Use `@PostAuthorize` for resource ownership checks.
- Map string path/query params to Enums via Spring `Converter` (e.g., `OrderStatusConverter`).
- Cache dual eviction: when updating data with both a public and admin view key, use `@Caching` to evict both.

### Chat Server (Node.js)
- All controller methods must be wrapped in `AsyncHandler` middleware.
- Business logic belongs in `service/` — socket event routing belongs in `sockets/`.
- All DB schema changes require a Sequelize CLI migration. Never modify `model/` files without a migration.
- Abstract model access through `common/Repository.js` for base CRUD.
- All HTTP responses must use the `ApiResponse` class.
- Socket events must use `lowerCamelCase` naming (e.g., `receiveMessage`, `userTyping`).

### Client (React)
- Organize features under `src/features/<domain>/` — each folder owns its components, hooks, and services.
- Reusable atomic components go in `src/components/ui/` (Shadcn) or `src/components/common/`.
- Always use `cn(...)` from `lib/utils.js` for conditional Tailwind class merging — never inline styles.
- Centralize React Query keys as `['entity', filters/id]`. Always pluralize base keys (e.g., `['products']`).
- Mutations must have `onSuccess` handlers that invalidate relevant queries.
- Use `PageLoadingOverlay` for full-page transitions; `ButtonLoading` for form submissions.
- Use `BackButton` in all detail/drill-down views.
- Display toast notifications via `toastify(type, message)` from `common/toastify.js` — never raw `alert()`.
- Map backend validation errors to form fields via `handleErrors(error, setError)`.

## Git & CI Workflow

- **Branches:** `main`/`master` = production; `develop` = integration.
- CI runs on push to `main`, `master`, `develop` and on PRs to `main`/`master`.
- **CI/CD workflows (GitHub Actions):**
  1. **`.github/workflows/ci.yml`** (every push/PR):
     - `server-build` — `./gradlew build` for `server` (JDK 21 Temurin).
     - `gateway-build` — `./gradlew build` for `gateway` (JDK 21 Temurin).
     - `client-build` — `npm ci --legacy-peer-deps && npm run lint && npm test && npm run build` for `client` (Node 22).
     - `chat-server-build` — `npm ci && npm run lint:security && npm test` for `server_chat` (Node 22).
     - `sast-java` — `./gradlew spotbugsMain` on `server` and `gateway`.
     - `sca-npm` — `npm audit --audit-level=high` on `server_chat` and `client`.
     - `secret-scan` — Gitleaks full-history secret check (`fetch-depth: 0`).
     - `trivy-scan` — Trivy filesystem `vuln,secret,misconfig` scan (`CRITICAL`, including `tests/e2e/package-lock.json` and Dockerfiles).
     - `docker-build` — creates stub `.env`, runs `docker compose build`, and scans the 4 built app images (`ecom-server`, `ecom-gateway`, `ecom-chat-server`, `ecom-client`) with Trivy (`CRITICAL`).
     - `e2e-smoke` (`workflow_dispatch` only) — boots the 9 core Compose services with `dev` `.env` + self-signed TLS certs and runs `tests/e2e` (`npm run test:e2e`) against `https://localhost`.
     - `ci-passed` — fails if any critical CI job above fails.
  2. **`.github/workflows/sca-java.yml`** (weekly Mon 06:00 UTC + manual) — OWASP Dependency-Check (`failBuildOnCVSS = 9`).
  3. **`.github/workflows/dast-zap.yml`** (weekly Mon 03:00 UTC + manual) — boots Compose stack in `dev`, runs OWASP ZAP `zap-baseline.py` + `zap-api-scan.py` (plus optional credentialed scan), enforces High-risk gate, and uploads reports.
- **Pre-push CI/CD checklist (required before committing or pushing):**
  - Mirror every new `${VAR}` (including Spring `application*.yml`) or `VITE_*` build arg (`client/Dockerfile` `ARG`/`ENV`) in `docker-compose.yml`, `.github/workflows/ci.yml` (`docker-build` & `e2e-smoke`, keeping boot secret stubs `>= 32` chars), `.github/workflows/dast-zap.yml`, and [deployment.md](./deployment.md).
  - Sync lockfiles (`package-lock.json` via `npm install --legacy-peer-deps` in `client/`, `npm install` in `server_chat/` and `tests/e2e/`) whenever dependencies change so `npm ci` passes; keep `server/gradlew` and `gateway/gradlew` executable (`+x`) with LF endings.
  - Never commit test tokens/secrets even temporarily in an un-squashed commit (Gitleaks scans `fetch-depth: 0` history).
  - Run `./gradlew build spotbugsMain` (`server` & `gateway`), `npm run lint:security && npm test && npm audit --audit-level=high` (`server_chat`), `npm run lint && npm test && npm run build && npm audit --audit-level=high` (`client`), `sh -n scripts/smoke-test.sh scripts/health-check.sh && bash -n scripts/backup-db.sh`, and the YAML/Compose/Dockerfile parity check in [verify SKILL](../.agents/skills/verify/SKILL.md).
  - Confirm changes to `/actuator/*`, OpenAPI/Swagger routes, Gateway port `8080`, `config/*.properties`, `REVOKED_TOKENS_PREFIX`, core Compose services (`e2e-smoke` 9-service list), or `nginx-proxy.conf` still match `scripts/smoke-test.sh`, `tests/e2e/specs/api/api-security.spec.js`, and `dast-zap.yml`.

## Database Migrations (Main Server)

- Location: `server/src/main/resources/db/migration/`
- Tool: Flyway (auto-runs on startup)
- Naming: `V<Version>__<Description>.sql` — e.g., `V5__add_discount_coupons.sql`
- Migration scripts must be idempotent. Never use destructive DDL on production tables.
- Existing migrations: `V1__init_schema.sql`, `V2__index.sql`, `V3__initial_data.sql`, `V4__add_stock_remaining_check_constraint.sql`

## Environment Variables

The root `.env` file is shared across all services via `docker-compose.yml`. Each service consumes only the variables it needs. See [deployment.md](./deployment.md) for the full variable reference.
