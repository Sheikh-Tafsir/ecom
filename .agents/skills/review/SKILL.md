---
name: review
description: >-
  Run two parallel read-only reviewers checking AGENTS.md contracts and security/runtime hygiene.
  Use when reviewing pull requests, branch diffs, or multi-service changes in ecom.
---

# Two-Pass Parallel Code Review (`ecom`)

Dispatch two parallel `research` subagents with the current `git diff` and changed file paths before approving or committing changes.

## Reviewer 1 — Contracts & Architecture (`AGENTS.md` / ADRs)

Inspect all changed files against [AGENTS.md](../../../AGENTS.md) and ADRs (`docs/decisions/001`–`007`):

1. **HTTP & DTOs:** Spring controllers return `ApiResponse<T>` with DTOs only (no raw JPA entities); Java timestamps use `java.time.Instant` (never `LocalDateTime`).
2. **Transactions & Caching:** State-changing Spring service methods carry `@Transactional`; cache names come from `CacheConstants.java` with `@Cacheable` / `@Caching`.
3. **Database & Migrations:** No model/entity changes without a corresponding new migration (`server/src/main/resources/db/migration/V*` or `server_chat/migrations/V*`). Never modify already-applied migration files.
4. **Messaging & Idempotency:** Chat writes go over HTTP with `Idempotency-Key` / `client_id` deduplication; React Query infinite caches preserve newest page at `pages[0]`; config files never hardcode `${VAR:default}`.
5. **CI/CD & Packaging Parity:** Verify `.github/workflows/ci.yml` (`server-build`, `gateway-build`, `client-build`, `chat-server-build`, `docker-build`, `e2e-smoke`), `.github/workflows/dast-zap.yml`, `.github/workflows/sca-java.yml`, `docker-compose.yml`, `client/Dockerfile`, `scripts/smoke-test.sh`, and `docs/deployment.md` reflect all new `${VAR}` env vars (Compose and Spring YAML, plus `>= 32`-char secret stubs in boot steps), `VITE_*` build args (`client/Dockerfile` `ARG`/`ENV` + `docker-compose.yml`), `package-lock.json` lockfile sync for `npm ci`, ports, healthcheck endpoints, `/actuator/*` or OpenAPI rules, and test/build commands (Temurin JDK 21, Node 22, client `npm ci --legacy-peer-deps`).

## Reviewer 2 — Security & Runtime Hygiene

Inspect all changed files for security regressions and operational hazards:

1. **Auth & Authorization:** Gateway + Main Server `@PreAuthorize`/`@PostAuthorize` intact; every Socket.IO connection passes `socketAuthMiddleware`; DM block checks derive target from `chatId` whenever present (never letting `receiverId` override `chatId`).
2. **Rate Limiting & Proxies:** Behind `nginx` and `gateway`, rate limiters trust configured proxy IPs/CIDRs and fail closed without unknown `remoteAddress`; `RequestUtil` only reads forwarded headers from trusted hops.
3. **Node & Logging Safety:** Zero `console.log` in `server_chat/` (use `logger.js`); async handlers/socket listeners guard `ack` (`typeof ack === 'function'`), validate payloads inside `try`, and handle rejections safely.
4. **Containers, Secrets & Security CI:** Dockerfiles/build contexts exclude `.env`, test suites, and secret files (`.dockerignore`); zero secret literals/tokens committed even in intermediate un-squashed commits (`secret-scan` runs Gitleaks with `fetch-depth: 0`); `npm run lint:security`, `client` ESLint (`--report-unused-disable-directives --max-warnings 0`), `sca-npm` (`npm audit --audit-level=high`), `sast-java` (`spotbugsMain` + FindSecBugs `HIGH`), `trivy-scan` (repo + `tests/e2e/package-lock.json` + 4 built `ecom-*` images, `CRITICAL`), and `dast-zap.yml` token masking/redaction & non-prod toggles stay green and free of leaked credentials or UID permission bugs.
