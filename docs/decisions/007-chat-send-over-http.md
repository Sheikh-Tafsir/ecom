# ADR 007 — Chat Writes Over HTTP REST, Real-Time Delivery Over WebSocket

**Status:** Accepted  
**Date:** 2026-11-27  

## Context

In the initial design, clients sent chat messages (`send-message`) and managed groups (`group-create-request`, `group-update-request`) over Socket.IO events. That bypassed standard HTTP middleware (`AuthenticationMiddleware`, gateway token revocation, `AsyncHandler`/`ErrorHandler`, access logging, `express-rate-limit`), allowed unguarded socket crashes (F-11), omitted block-check consistency when both `receiverId` and `chatId` were present (F-28), and offered no HTTP `Idempotency-Key` deduplication.

At the same time, real-time incoming delivery (`receive-message`, `chat-updated`, `messages-seen`), room membership (`join-chat`, `leave-chat`), presence, and typing indicators depend on a persistent Socket.IO channel.

## Decision

Split chat transport by responsibility:

- **HTTP REST (`POST`/`DELETE`) handles durable state writes:**
  - `POST /chats/:id/messages` and `POST /chats/messages` send messages (existing conversation or new DM).
  - `POST /chats/groups` and `POST /chats/groups/:id/participants` create/update groups.
  - `POST /uploads` and `POST /uploads/signature` handle chat image uploads.
  - Clients attach a UUID `Idempotency-Key` header (and matching UUID `tempId`) per send; `server_chat` persists `messages.client_id` (`V3__message_client_id.sql`) with a partial unique index `(sender_id, client_id)` and returns `200 OK` with the existing message on retry rather than creating duplicates.
- **Socket.IO remains the server-push & ephemeral channel:**
  - Outbound broadcasts after DB commit: `receive-message`, `chat-updated`, `messages-seen`, `user-blocked`, `user-presence`, and `notification`.
  - Ephemeral / connection-bound client events: `join-chat`, `leave-chat`, `presence-query`, and `typing`.
- **Legacy socket write handlers** (`socketMessageHandlers.js`, `socketGroupHandlers.js`, and `send-message` / `group-create-request` / `group-update-request` events) have now been retired; all chat writes go through the HTTP endpoints above.

## End-to-End Send Flow

```text
React client (optimistic tempMessage keyed by UUID tempId)
  │  POST /api/chats/:id/messages (Authorization + Idempotency-Key: <tempId>)
  ▼
Nginx Proxy ──▶ Spring Cloud Gateway (JWT validation, revocation, rate limit)
  ▼
Chat Server (AuthenticationMiddleware → userApiLimiter → MessageService)
  ├── Block & rate-limit checks
  ├── Atomic PostgreSQL transaction (messages + client_id unique index + receipts)
  ├── Reconciles duplicate retries via 200 OK without re-broadcasting
  └── Post-commit Socket.IO emit to chat_<id> & user_<participantId>
```

## Trade-offs Accepted

| Benefit | Cost |
| :--- | :--- |
| Full gateway JWT/revocation enforcement, per-user REST rate limits, and structured `ApiResponse` errors | A few ms extra HTTP/gateway hop latency compared to raw socket emit |
| Native retry idempotency (`Idempotency-Key` + `ux_messages_sender_client`) | Client reconciles optimistic messages by `tempId`/`id` across HTTP `201`/`200` and Socket.IO echo (whichever arrives first, per ADR 005) |
| Legacy write socket events can be retired cleanly later | Temporary dual support window until old frontend bundles expire |
