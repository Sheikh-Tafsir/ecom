-- ==========================================================
-- Chat Server Migration: Automated System Messages Support
-- Version: V5__support_system_messages.sql
-- ==========================================================

ALTER TABLE messages
    ALTER COLUMN sender_id DROP NOT NULL;

COMMENT ON COLUMN messages.sender_id IS 'Sender user UUID, or NULL for automated system messages';
COMMENT ON COLUMN messages.content_type IS 'Message content type: ''text'', ''image'', ''system''';
