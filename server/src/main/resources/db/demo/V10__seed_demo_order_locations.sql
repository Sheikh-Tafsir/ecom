-- ==========================================================
-- E-Commerce Flyway Demo Migration: Demo Order Delivery Coordinates
-- Version: V10__seed_demo_order_locations.sql
-- NOTE: Lives under db/demo/ (dev profile only). Populates representative
--       Dhaka map coordinates for the seeded orders in V8__demo_orders.sql.
-- ==========================================================

-- Dhanmondi orders (Alice)
UPDATE orders
SET delivery_lat = 23.7461,
    delivery_lng = 90.3742
WHERE id IN (
    'a0000000-0000-0000-0000-000000000001',
    'a0000000-0000-0000-0000-000000000004',
    'a0000000-0000-0000-0000-000000000007'
)
  AND delivery_lat IS NULL;

-- Banani orders (Bob)
UPDATE orders
SET delivery_lat = 23.7937,
    delivery_lng = 90.4066
WHERE id IN (
    'a0000000-0000-0000-0000-000000000002',
    'a0000000-0000-0000-0000-000000000005'
)
  AND delivery_lat IS NULL;

-- Uttara orders (Carol)
UPDATE orders
SET delivery_lat = 23.8759,
    delivery_lng = 90.3795
WHERE id IN (
    'a0000000-0000-0000-0000-000000000003',
    'a0000000-0000-0000-0000-000000000006'
)
  AND delivery_lat IS NULL;
