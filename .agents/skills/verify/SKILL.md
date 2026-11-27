---
name: verify
description: >-
  Run lint, unit, security, build, and optional E2E verification across ecom services.
  Use before finishing edits or proposing commits in ecom.
---

# Verification Workflow (`ecom`)

Run the checks matching the modified services from the repository root (`/home/tafsirrubaiyat/web-projects/ecom`).

## 1. Chat Server (`server_chat/`)

```bash
cd server_chat && npm run lint:security && npm test
```

If dependencies changed in `server_chat/package*.json`, also verify:

```bash
cd server_chat && npm audit --audit-level=high
```

## 2. Client (`client/`)

```bash
cd client && npm run lint && npm test && npm run build
```

If `client/package*.json` changed:

```bash
cd client && npm audit --audit-level=high
```

## 3. Java Services (`server/` and `gateway/`)

Host machines running JDK 8 fail directly on Spring Boot 3.5 Gradle plugins (`spring-boot-gradle-plugin` requires Java 17+). Run Gradle inside a JDK 21 container sharing the local Gradle cache:

```bash
docker run --rm \
  -v "$PWD:/workspace" -w /workspace/server \
  -v "$HOME/.gradle:/root/.gradle" \
  eclipse-temurin:21-jdk-alpine ./gradlew test spotbugsMain --no-daemon

docker run --rm \
  -v "$PWD:/workspace" -w /workspace/gateway \
  -v "$HOME/.gradle:/root/.gradle" \
  eclipse-temurin:21-jdk-alpine ./gradlew test spotbugsMain --no-daemon
```

## 4. End-to-End Smoke Suite (`tests/e2e/`, when stack is running)

Defaults to `https://localhost:${APP_SSL_PORT:-8443}`:

```bash
cd tests/e2e && npm run test:e2e
```

To run credential-gated specs (`auth`, `order`, `chat`), set `E2E_USER_EMAIL` and `E2E_USER_PASSWORD`.
