-- ==========================================================
-- E-Commerce Flyway Database Migration: Demo Delivery & Order Data
-- Version: V8__demo_orders.sql
-- NOTE: Lives under db/demo/ (dev profile only). Adds a demo Delivery Man
--       account and representative orders across delivery & fulfillment flows.
-- ==========================================================

-- 1. Seed Demo Delivery Man user (password: delivery123)
INSERT INTO users (id, name, email, password, gender, status) VALUES
    ('10000000-0000-0000-0000-000000000004', 'David Courier', 'delivery@example.com', '$2a$10$/OoWoH/VsOu4RLDtJ4da7.ThZoMvhuRa2afCeXP42UYc81pahEEoC', 0, 'ACTIVE')
ON CONFLICT (email) DO NOTHING;

INSERT INTO user_roles (user_id, role_id) VALUES
    ('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000003')
ON CONFLICT DO NOTHING;

-- 2. Seed Demo Orders, Order Items, Order History, Payments, Sales, and adjust stock
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM orders WHERE id = 'a0000000-0000-0000-0000-000000000001') THEN
        -- Orders
        INSERT INTO orders (id, user_id, total_price, status, name, phone, address, payment_method, paid, idempotency_key, created_at, updated_at) VALUES
            -- SHIPPED (3 orders waiting in Delivery Man's default queue)
            ('a0000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 119.98, 'SHIPPED',   'Alice Johnson', '01711112222', 'House 14, Road 6, Dhanmondi, Dhaka 1205', 'CASH_ON_DELIVERY', false, 'seed-order-0001', NOW() - INTERVAL '2 days', NOW() - INTERVAL '1 day'),
            ('a0000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 129.99, 'SHIPPED',   'Bob Williams',  '01822223333', 'Flat 4B, Block E, Banani, Dhaka 1213',    'BKASH',            true,  'seed-order-0002', NOW() - INTERVAL '2 days', NOW() - INTERVAL '20 hours'),
            ('a0000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003', 74.98,  'SHIPPED',   'Carol Davis',   '01933334444', 'Plot 22, Sector 7, Uttara, Dhaka 1230',   'CASH_ON_DELIVERY', false, 'seed-order-0003', NOW() - INTERVAL '1 day',  NOW() - INTERVAL '12 hours'),
            -- DELIVERED (1 completed delivery by Delivery Man)
            ('a0000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000001', 39.99,  'DELIVERED', 'Alice Johnson', '01711112222', 'House 14, Road 6, Dhanmondi, Dhaka 1205', 'CASH_ON_DELIVERY', true,  'seed-order-0004', NOW() - INTERVAL '4 days', NOW() - INTERVAL '2 days'),
            -- RETURNED (1 returned delivery recorded by Delivery Man)
            ('a0000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000002', 89.99,  'RETURNED',  'Bob Williams',  '01822223333', 'Flat 4B, Block E, Banani, Dhaka 1213',    'BKASH',            true,  'seed-order-0005', NOW() - INTERVAL '3 days', NOW() - INTERVAL '1 day'),
            -- ACCEPTED (ready for Admin to mark Shipped so it enters Delivery queue)
            ('a0000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000003', 64.98,  'ACCEPTED',  'Carol Davis',   '01933334444', 'Plot 22, Sector 7, Uttara, Dhaka 1230',   'BKASH',            true,  'seed-order-0006', NOW() - INTERVAL '10 hours', NOW() - INTERVAL '6 hours'),
            -- PENDING (recent order — under 2 days so auto-reject scheduler preserves it)
            ('a0000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000001', 59.99,  'PENDING',   'Alice Johnson', '01711112222', 'House 14, Road 6, Dhanmondi, Dhaka 1205', 'CASH_ON_DELIVERY', false, 'seed-order-0007', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '2 hours')
        ON CONFLICT DO NOTHING;

        -- Order Items
        INSERT INTO order_items (id, order_id, product_id, quantity, unit_price, created_at) VALUES
            ('a1000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 1, 89.99,  NOW() - INTERVAL '2 days'),
            ('a1000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000003', 1, 29.99,  NOW() - INTERVAL '2 days'),
            ('a1000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000004', 1, 129.99, NOW() - INTERVAL '2 days'),
            ('a1000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000015', 1, 49.99,  NOW() - INTERVAL '1 day'),
            ('a1000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000005', 1, 24.99,  NOW() - INTERVAL '1 day'),
            ('a1000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000010', 1, 39.99,  NOW() - INTERVAL '4 days'),
            ('a1000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000005', '30000000-0000-0000-0000-000000000001', 1, 89.99,  NOW() - INTERVAL '3 days'),
            ('a1000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000006', '30000000-0000-0000-0000-000000000009', 1, 19.99,  NOW() - INTERVAL '10 hours'),
            ('a1000000-0000-0000-0000-000000000009', 'a0000000-0000-0000-0000-000000000006', '30000000-0000-0000-0000-000000000011', 1, 44.99,  NOW() - INTERVAL '10 hours'),
            ('a1000000-0000-0000-0000-000000000010', 'a0000000-0000-0000-0000-000000000007', '30000000-0000-0000-0000-000000000014', 1, 59.99,  NOW() - INTERVAL '2 hours')
        ON CONFLICT DO NOTHING;

        -- Order Status Timeline History
        INSERT INTO order_history (id, order_id, from_status, to_status, changed_by_user_id, comment, created_at) VALUES
            -- Order 1 (SHIPPED)
            ('a2000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', NULL,        'PENDING',   '10000000-0000-0000-0000-000000000001', 'Order created', NOW() - INTERVAL '2 days'),
            ('a2000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'PENDING',   'ACCEPTED',  '00000000-0000-7000-8000-000000000001', 'Confirmed by store', NOW() - INTERVAL '36 hours'),
            ('a2000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'ACCEPTED',  'SHIPPED',   '00000000-0000-7000-8000-000000000001', 'Dispatched with courier', NOW() - INTERVAL '1 day'),
            -- Order 2 (SHIPPED)
            ('a2000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000002', NULL,        'PENDING',   '10000000-0000-0000-0000-000000000002', 'Order created', NOW() - INTERVAL '2 days'),
            ('a2000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000002', 'PENDING',   'ACCEPTED',  '10000000-0000-0000-0000-000000000002', 'Accepted upon bKash payment confirmation', NOW() - INTERVAL '42 hours'),
            ('a2000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000002', 'ACCEPTED',  'SHIPPED',   '00000000-0000-7000-8000-000000000001', 'Handed over to delivery team', NOW() - INTERVAL '20 hours'),
            -- Order 3 (SHIPPED)
            ('a2000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000003', NULL,        'PENDING',   '10000000-0000-0000-0000-000000000003', 'Order created', NOW() - INTERVAL '1 day'),
            ('a2000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000003', 'PENDING',   'ACCEPTED',  '00000000-0000-7000-8000-000000000001', 'Stock verified and packed', NOW() - INTERVAL '18 hours'),
            ('a2000000-0000-0000-0000-000000000009', 'a0000000-0000-0000-0000-000000000003', 'ACCEPTED',  'SHIPPED',   '00000000-0000-7000-8000-000000000001', 'Out for doorstep delivery', NOW() - INTERVAL '12 hours'),
            -- Order 4 (DELIVERED)
            ('a2000000-0000-0000-0000-000000000010', 'a0000000-0000-0000-0000-000000000004', NULL,        'PENDING',   '10000000-0000-0000-0000-000000000001', 'Order created', NOW() - INTERVAL '4 days'),
            ('a2000000-0000-0000-0000-000000000011', 'a0000000-0000-0000-0000-000000000004', 'PENDING',   'ACCEPTED',  '00000000-0000-7000-8000-000000000001', 'Confirmed by store', NOW() - INTERVAL '3 days 12 hours'),
            ('a2000000-0000-0000-0000-000000000012', 'a0000000-0000-0000-0000-000000000004', 'ACCEPTED',  'SHIPPED',   '00000000-0000-7000-8000-000000000001', 'Dispatched to courier', NOW() - INTERVAL '3 days'),
            ('a2000000-0000-0000-0000-000000000013', 'a0000000-0000-0000-0000-000000000004', 'SHIPPED',   'DELIVERED', '10000000-0000-0000-0000-000000000004', 'Delivered and COD collected', NOW() - INTERVAL '2 days'),
            -- Order 5 (RETURNED)
            ('a2000000-0000-0000-0000-000000000014', 'a0000000-0000-0000-0000-000000000005', NULL,        'PENDING',   '10000000-0000-0000-0000-000000000002', 'Order created', NOW() - INTERVAL '3 days'),
            ('a2000000-0000-0000-0000-000000000015', 'a0000000-0000-0000-0000-000000000005', 'PENDING',   'ACCEPTED',  '10000000-0000-0000-0000-000000000002', 'Accepted upon bKash payment confirmation', NOW() - INTERVAL '2 days 18 hours'),
            ('a2000000-0000-0000-0000-000000000016', 'a0000000-0000-0000-0000-000000000005', 'ACCEPTED',  'SHIPPED',   '00000000-0000-7000-8000-000000000001', 'Dispatched to courier', NOW() - INTERVAL '2 days'),
            ('a2000000-0000-0000-0000-000000000017', 'a0000000-0000-0000-0000-000000000005', 'SHIPPED',   'RETURNED',  '10000000-0000-0000-0000-000000000004', 'Customer unavailable at doorstep after 2 attempts', NOW() - INTERVAL '1 day'),
            -- Order 6 (ACCEPTED)
            ('a2000000-0000-0000-0000-000000000018', 'a0000000-0000-0000-0000-000000000006', NULL,        'PENDING',   '10000000-0000-0000-0000-000000000003', 'Order created', NOW() - INTERVAL '10 hours'),
            ('a2000000-0000-0000-0000-000000000019', 'a0000000-0000-0000-0000-000000000006', 'PENDING',   'ACCEPTED',  '10000000-0000-0000-0000-000000000003', 'Accepted upon bKash payment confirmation', NOW() - INTERVAL '6 hours'),
            -- Order 7 (PENDING)
            ('a2000000-0000-0000-0000-000000000020', 'a0000000-0000-0000-0000-000000000007', NULL,        'PENDING',   '10000000-0000-0000-0000-000000000001', 'Order created', NOW() - INTERVAL '2 hours')
        ON CONFLICT DO NOTHING;

        -- Payments for bKash orders
        INSERT INTO payments (id, order_id, payment_intent_id, transaction_id, merchant_invoice_number, amount, status, created_at, updated_at) VALUES
            ('a3000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'BKASH_DEMO_PAY_0002', 'TRX_DEMO_0002', 'INV-DEMO-0002', 129.99, 'COMPLETED', NOW() - INTERVAL '42 hours', NOW() - INTERVAL '42 hours'),
            ('a3000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000005', 'BKASH_DEMO_PAY_0005', 'TRX_DEMO_0005', 'INV-DEMO-0005', 89.99,  'COMPLETED', NOW() - INTERVAL '2 days 18 hours', NOW() - INTERVAL '2 days 18 hours'),
            ('a3000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000006', 'BKASH_DEMO_PAY_0006', 'TRX_DEMO_0006', 'INV-DEMO-0006', 64.98,  'COMPLETED', NOW() - INTERVAL '6 hours', NOW() - INTERVAL '6 hours')
        ON CONFLICT DO NOTHING;

        -- Sales entries for accepted/shipped/delivered/returned orders
        INSERT INTO sales (id, product_id, order_id, quantity, profit, created_at) VALUES
            ('a4000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 1, 44.99, NOW() - INTERVAL '36 hours'),
            ('a4000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 1, 19.99, NOW() - INTERVAL '36 hours'),
            ('a4000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000002', 1, 69.99, NOW() - INTERVAL '42 hours'),
            ('a4000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000015', 'a0000000-0000-0000-0000-000000000003', 1, 29.99, NOW() - INTERVAL '18 hours'),
            ('a4000000-0000-0000-0000-000000000005', '30000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000003', 1, 16.99, NOW() - INTERVAL '18 hours'),
            ('a4000000-0000-0000-0000-000000000006', '30000000-0000-0000-0000-000000000010', 'a0000000-0000-0000-0000-000000000004', 1, 24.99, NOW() - INTERVAL '3 days 12 hours'),
            ('a4000000-0000-0000-0000-000000000007', '30000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000005', 1, 44.99, NOW() - INTERVAL '2 days 18 hours'),
            ('a4000000-0000-0000-0000-000000000008', '30000000-0000-0000-0000-000000000009', 'a0000000-0000-0000-0000-000000000006', 1, 13.99, NOW() - INTERVAL '6 hours'),
            ('a4000000-0000-0000-0000-000000000009', '30000000-0000-0000-0000-000000000011', 'a0000000-0000-0000-0000-000000000006', 1, 26.99, NOW() - INTERVAL '6 hours')
        ON CONFLICT DO NOTHING;

        -- Adjust product quantities for non-returned reserved/shipped/delivered/accepted/pending orders
        UPDATE products SET quantity = GREATEST(0, quantity - 1)
        WHERE id IN (
            '30000000-0000-0000-0000-000000000001', -- Order 1 (Order 5 was RETURNED so quantity restored)
            '30000000-0000-0000-0000-000000000003', -- Order 1
            '30000000-0000-0000-0000-000000000004', -- Order 2
            '30000000-0000-0000-0000-000000000015', -- Order 3
            '30000000-0000-0000-0000-000000000005', -- Order 3
            '30000000-0000-0000-0000-000000000010', -- Order 4
            '30000000-0000-0000-0000-000000000009', -- Order 6
            '30000000-0000-0000-0000-000000000011', -- Order 6
            '30000000-0000-0000-0000-000000000014'  -- Order 7
        );

        -- Consume stock_items.remaining for ACCEPTED / SHIPPED / DELIVERED / RETURNED items
        UPDATE stock_items SET remaining = GREATEST(0, remaining - 2)
        WHERE id = '51000000-0000-0000-0000-000000000001'; -- Headphones (Order 1 + Order 5)

        UPDATE stock_items SET remaining = GREATEST(0, remaining - 1)
        WHERE id IN (
            '51000000-0000-0000-0000-000000000003',
            '51000000-0000-0000-0000-000000000004',
            '51000000-0000-0000-0000-000000000005',
            '51000000-0000-0000-0000-000000000009',
            '51000000-0000-0000-0000-000000000010',
            '51000000-0000-0000-0000-000000000011',
            '51000000-0000-0000-0000-000000000015'
        );
    END IF;
END $$;
