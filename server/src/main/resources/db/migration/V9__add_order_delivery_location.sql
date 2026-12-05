-- ==========================================================
-- E-Commerce Flyway Database Migration: Order Delivery Coordinates
-- Version: V9__add_order_delivery_location.sql
-- ==========================================================

ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS delivery_lat DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS delivery_lng DOUBLE PRECISION;
