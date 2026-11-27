---
name: review
description: >-
  Run two parallel read-only reviewers checking AGENTS.md contracts and security/runtime hygiene.
  Use when reviewing pull requests, branch diffs, or multi-service changes in ecom.
---

# Two-Pass Parallel Code Review (`ecom`)

Dispatch two parallel `research` subagents with the current `git diff` and changed file paths before approving or committing changes.

## Reviewer 1 — Contracts & Architecture (`AGENTS.md` / ADRs)

Inspect all changed files against [AGENTS.md](../../AGENTS.md) and ADRs (`docs/decisions/001`–`007`):

1. **HTTP & DTOs:** Spring controllers return `ApiResponse<T>` with DTOs only (no raw JPA entities); Java timestamps use `java.time.Instant` (never `LocalDateTime`).
2. **Transactions & Caching:** State-changing Spring service methods carry `@Transactional`; cache names come from `CacheConstants.java` with `@Cacheable` / `@Caching`.
3. **Database & Migrations:** No model/entity changes without a corresponding new migration (`server/src/main/resources/db/migration/V*` or `server_chat/migrations/V*`). Never modify already-applied migration files.
4. **Messaging & Idempotency:** Chat writes go over HTTP with `Idempotency-Key` / `client_id` deduplication; React Query infinite caches preserve newest page at `pages[0]`; config files never hardcode `${VAR:default}`.

## Reviewer 2 — Security & Runtime Hygiene

Inspect all changed files for security regressions and operational hazards:

1. **Auth & Authorization:** Gateway + Main Server `@PreAuthorize`/`@PostAuthorize` intact; every Socket.IO connection passes `socketAuthMiddleware`; DM block checks derive target from `chatId` whenever present (never letting `receiverId` override `chatId`).
2. **Rate Limiting & Proxies:** Behind `nginx` and `gateway`, rate limiters trust private proxy hops (`loopback, linklocal, uniquelocal`) and bucket authenticated routes by `req.user.id`.
3. **Node & Logging Safety:** Zero `console.log` in `server_chat/` (use `logger.js`); async handlers/socket listeners guard `ack` (`typeof ack === 'function'`), validate payloads inside `try`, and handle rejections safely.
4. **Containers & Secrets:** Dockerfiles/build contexts exclude `.env`, test suites, and secret files (`.dockerignore`); `npm run lint:security` and `npm audit --audit-level=high` pass cleanly.
