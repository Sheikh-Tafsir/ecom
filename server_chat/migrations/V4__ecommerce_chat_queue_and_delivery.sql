-- ==========================================================
-- Chat Server Migration: Role-Scoped Support Queue & Delivery Threads
-- Version: V4__ecommerce_chat_queue_and_delivery.sql
-- ==========================================================

ALTER TABLE chats
    ADD COLUMN IF NOT EXISTS status      VARCHAR(16) NOT NULL DEFAULT 'open',
    ADD COLUMN IF NOT EXISTS assigned_to UUID,
    ADD COLUMN IF NOT EXISTS created_by  UUID,
    ADD COLUMN IF NOT EXISTS order_id    UUID,
    ADD COLUMN IF NOT EXISTS closed_at   TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS closed_by   UUID;

CREATE INDEX IF NOT EXISTS idx_chats_type_status_last_sent
    ON chats (type, status, last_sent DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_chats_assigned_to_status
    ON chats (assigned_to, status)
    WHERE assigned_to IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_chats_order_id
    ON chats (order_id)
    WHERE order_id IS NOT NULL;

-- Prevent duplicate open general support threads per requester
CREATE UNIQUE INDEX IF NOT EXISTS uq_chats_open_support_general
    ON chats (created_by)
    WHERE type = 'support' AND status = 'open' AND order_id IS NULL AND created_by IS NOT NULL;

-- Prevent duplicate open order-specific support threads per (requester, order_id)
CREATE UNIQUE INDEX IF NOT EXISTS uq_chats_open_support_order
    ON chats (created_by, order_id)
    WHERE type = 'support' AND status = 'open' AND order_id IS NOT NULL AND created_by IS NOT NULL;

-- Enforce at most one delivery conversation per order
CREATE UNIQUE INDEX IF NOT EXISTS uq_chats_delivery_order
    ON chats (order_id)
    WHERE type = 'delivery' AND order_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS conversation_events
(
    id         UUID PRIMARY KEY,
    chat_id    UUID        NOT NULL REFERENCES chats (id) ON UPDATE CASCADE ON DELETE CASCADE,
    actor_id   UUID,
    event_type VARCHAR(48) NOT NULL,
    target_id  UUID,
    metadata   TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_conversation_events_chat_created
    ON conversation_events (chat_id, created_at ASC);
