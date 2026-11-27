ALTER TABLE messages ADD COLUMN IF NOT EXISTS client_id UUID;

CREATE UNIQUE INDEX IF NOT EXISTS ux_messages_sender_client
    ON messages (sender_id, client_id) WHERE client_id IS NOT NULL;
