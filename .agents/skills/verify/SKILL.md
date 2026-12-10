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

If dependencies changed in `server_chat/package*.json` (always checked by CI `sca-npm`):

```bash
cd server_chat && npm audit --audit-level=high
```

## 2. Client (`client/`)

Note: CI installs client packages with `npm ci --legacy-peer-deps`.

```bash
cd client && npm run lint && npm test && npm run build
```

If `client/package*.json` changed (always checked by CI `sca-npm`):

```bash
cd client && npm audit --audit-level=high
```

## 3. Java Services (`server/` and `gateway/`)

Host machines running older JDKs fail directly on Spring Boot / Gradle plugins (`spring-boot-gradle-plugin` requires Java 17+, and CI uses Java 21 Temurin). Run Gradle inside a JDK 21 container sharing the local Gradle cache (if `~/.gradle` is locked by an IDE daemon, copy caches to `/tmp/ecom-gradle` and run with `--offline`):

```bash
docker run --rm \
  -v "$PWD:/workspace" -w /workspace/server \
  -v "$HOME/.gradle:/root/.gradle" \
  eclipse-temurin:21-jdk-alpine ./gradlew build spotbugsMain --no-daemon

docker run --rm \
  -v "$PWD:/workspace" -w /workspace/gateway \
  -v "$HOME/.gradle:/root/.gradle" \
  eclipse-temurin:21-jdk-alpine ./gradlew build spotbugsMain --no-daemon
```

## 4. End-to-End & API Smoke Suite (`tests/e2e/`, when stack is running)

Defaults to `https://localhost:${APP_SSL_PORT:-8443}`:

```bash
cd tests/e2e && npm run test:api && npm run test:e2e
```

To run credential-gated specs (`auth`, `order`, `chat`, `api`), set `E2E_USER_EMAIL` and `E2E_USER_PASSWORD` (and optionally `E2E_USER2_EMAIL` / `E2E_USER2_PASSWORD` for cross-user IDOR tests).

## 5. CI/CD & Workflow Parity (`.github/workflows/`, mandatory before finishing/pushing)

Ensure GitHub Actions (`ci.yml`, `dast-zap.yml`, `sca-java.yml`) will not break on push:

1. **Validate workflow YAML & shell scripts:**
   ```bash
   python3 -c "import glob, yaml; [yaml.safe_load(open(p)) for p in sorted(glob.glob('.github/workflows/*.yml'))]; print('Workflows valid')"
   sh -n scripts/smoke-test.sh scripts/health-check.sh && bash -n scripts/backup-db.sh
   test -x server/gradlew && test -x gateway/gradlew && echo "Gradle wrappers executable"
   ```
2. **Verify Compose, Spring config, `client/Dockerfile`, & CI stub `.env` parity** whenever any `${VAR}` or `VITE_*` build arg is added or modified in `docker-compose.yml`, `server/src/main/resources/`, `gateway/src/main/resources/`, `client/`, or `server_chat/`:
   ```bash
   python3 - <<'PY'
   import glob, re, pathlib

   def vars_in(p): return set(re.findall(r'\$\{([A-Z0-9_]+)(?::[^}]*)?\}', pathlib.Path(p).read_text()))

   compose_text = pathlib.Path("docker-compose.yml").read_text()
   req_compose = set(re.findall(r'\$\{([A-Z0-9_]+)(?::-[^}]*)?\}', compose_text))
   compose_env_keys = set(re.findall(r'^\s*-\s*([A-Z0-9_]+)=', compose_text, re.M))

   strict_spring = set()
   for p in sorted(glob.glob("server/src/main/resources/application*.yml") + glob.glob("gateway/src/main/resources/application*.yml")):
       strict_spring |= set(re.findall(r'\$\{([A-Z][A-Z0-9_]+)\}', pathlib.Path(p).read_text()))

   # Every VITE_* read in client/src must be declared in client/Dockerfile ARG/ENV and passed in docker-compose.yml
   vite_src = set()
   for p in pathlib.Path("client/src").rglob("*"):
       if p.is_file() and p.suffix in (".js", ".jsx", ".ts", ".tsx"):
           vite_src |= set(re.findall(r'import\.meta\.env\.(VITE_[A-Z0-9_]+)', p.read_text()))
   df = pathlib.Path("client/Dockerfile").read_text()
   missing_df = sorted(vite_src - set(re.findall(r'ARG\s+(VITE_[A-Z0-9_]+)', df)))
   assert not missing_df, f"client/Dockerfile missing ARG VITE_*: {missing_df}"

   for wf in (".github/workflows/ci.yml", ".github/workflows/dast-zap.yml"):
       text = pathlib.Path(wf).read_text()
       blocks = re.findall(r"cat\s*(?:<<\s*'?EOF'?\s*>\s*\.env|>\s*\.env\s*<<\s*'?EOF'?)(.*?)^\s*EOF", text, re.S | re.M)
       assert blocks, f"No .env block in {wf}"
       for i, b in enumerate(blocks, 1):
           kv = dict(re.findall(r'^\s*([A-Z0-9_]+)=(.*)$', b, re.M))
           missing = sorted((req_compose | strict_spring) - set(kv) - compose_env_keys)
           assert not missing, f"{wf} block #{i} missing vars: {missing}"
           if wf.endswith("dast-zap.yml") or i == 2:
               for s in ("ACCESS_TOKEN_SECRET", "REFRESH_TOKEN_SECRET", "INTERNAL_SERVICE_KEY"):
                   assert len(kv.get(s, "")) >= 32, f"{wf} block #{i} secret {s} < 32 chars"
   print("CI/DAST/Dockerfile parity OK")
   PY
   ```
3. **Check npm lockfiles, secrets, & Trivy/runtime CI parity:**
   - **Lockfile sync:** Any dependency edit in `client/`, `server_chat/`, or `tests/e2e/` MUST update and commit `package-lock.json` (`npm install --legacy-peer-deps` in `client/`, `npm install` in `server_chat/` and `tests/e2e/`) because CI runs `npm ci`.
   - **Git history & Trivy:** `secret-scan` runs Gitleaks over `fetch-depth: 0` (never commit temporary tokens/keys in un-squashed commits); `trivy-scan` checks `vuln,secret,misconfig` (`CRITICAL`) across Dockerfiles, repo files, and `tests/e2e/package-lock.json`, and `docker-build` scans `ecom-server`, `ecom-gateway`, `ecom-chat-server`, and `ecom-client` images.
   - **Edge, docs, & Compose runtime coupling:** Changes to `nginx-proxy.conf`, `/actuator/*`, Swagger/OpenAPI routes, Gateway host port `8080`, `config/*.properties` rate-limit keys, `POST /api/auth/login` token shape, or core Compose services must stay compatible with `scripts/smoke-test.sh`, `.github/workflows/ci.yml` (`e2e-smoke` 9-service boot list), and `.github/workflows/dast-zap.yml` (`dev` mode OpenAPI export + `tests/e2e/specs/api/api-security.spec.js`).
