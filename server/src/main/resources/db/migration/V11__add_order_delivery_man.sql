-- ==========================================================
-- E-Commerce Flyway Database Migration: Order Delivery Courier Assignment
-- Version: V11__add_order_delivery_man.sql
-- ==========================================================

ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS delivery_man_id UUID REFERENCES users (id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_orders_delivery_man_status
    ON orders (delivery_man_id, status)
    WHERE delivery_man_id IS NOT NULL;

-- Backfill demo orders already in active/completed delivery states when seeded courier exists
UPDATE orders
SET delivery_man_id = '10000000-0000-0000-0000-000000000004'
WHERE delivery_man_id IS NULL
  AND status IN ('SHIPPED', 'DELIVERED', 'RETURNED')
  AND EXISTS (SELECT 1 FROM users WHERE id = '10000000-0000-0000-0000-000000000004');
