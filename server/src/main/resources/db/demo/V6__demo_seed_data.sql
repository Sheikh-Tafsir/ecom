-- ==========================================================
-- E-Commerce Flyway Database Migration: Demo Seed Data
-- Version: V6__demo_seed_data.sql
-- NOTE: This migration lives under db/demo/ and is only
--       loaded when the 'demo' Flyway location is configured
--       (non-production environments).
-- ==========================================================

-- ── Additional Users ──
INSERT INTO users (id, name, email, password, gender, status) VALUES
    ('10000000-0000-0000-0000-000000000001', 'Alice Johnson',   'alice@example.com',   '$2a$10$23cmrFd71X2.HqvsbIPSZuUXBrxa6mZchbNBgW/3qgkk8c6kkHhyy', 1, 'ACTIVE'),
    ('10000000-0000-0000-0000-000000000002', 'Bob Williams',    'bob@example.com',     '$2a$10$23cmrFd71X2.HqvsbIPSZuUXBrxa6mZchbNBgW/3qgkk8c6kkHhyy', 0, 'ACTIVE'),
    ('10000000-0000-0000-0000-000000000003', 'Carol Davis',     'carol@example.com',   '$2a$10$23cmrFd71X2.HqvsbIPSZuUXBrxa6mZchbNBgW/3qgkk8c6kkHhyy', 1, 'ACTIVE')
ON CONFLICT (email) DO NOTHING;

-- Assign roles: Alice=User, Bob=User, Carol=User
INSERT INTO user_roles (user_id, role_id) VALUES
    ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000004'),
    ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000004'),
    ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000004')
ON CONFLICT DO NOTHING;

-- ── Categories ──
INSERT INTO categories (id, name) VALUES
    ('20000000-0000-0000-0000-000000000001', 'Electronics'),
    ('20000000-0000-0000-0000-000000000002', 'Clothing'),
    ('20000000-0000-0000-0000-000000000003', 'Books'),
    ('20000000-0000-0000-0000-000000000004', 'Home & Kitchen'),
    ('20000000-0000-0000-0000-000000000005', 'Sports & Outdoors'),
    ('20000000-0000-0000-0000-000000000006', 'Beauty & Health'),
    ('20000000-0000-0000-0000-000000000007', 'Toys & Games'),
    ('20000000-0000-0000-0000-000000000008', 'Accessories')
ON CONFLICT (name) DO NOTHING;

-- ── Products ──
-- rating and review_count match the actual reviews seeded below:
--   ...0001: 2 reviews, avg (5+4)/2 = 4.50
--   ...0002: 1 review,  avg 5/1     = 5.00
--   ...0003: 1 review,  avg 4/1     = 4.00
--   ...0004: 1 review,  avg 5/1     = 5.00
--   ...0005: 1 review,  avg 4/1     = 4.00
--   ...0006: 1 review,  avg 5/1     = 5.00
--   ...0012: 1 review,  avg 5/1     = 5.00
--   All others: 0 reviews, rating 0
INSERT INTO products (id, name, description, price, quantity, status, rating, review_count) VALUES
    ('30000000-0000-0000-0000-000000000001', 'Wireless Bluetooth Headphones', 'Premium noise-cancelling over-ear headphones with 30-hour battery life.', 89.99, 50, 'AVAILABLE', 4.50, 2),
    ('30000000-0000-0000-0000-000000000002', 'Smartphone 15 Pro',            'Latest flagship with AMOLED display, 256GB storage, and 5G.', 999.99, 25, 'AVAILABLE', 5.00, 1),
    ('30000000-0000-0000-0000-000000000003', 'Cotton T-Shirt Pack (3pc)',     'Premium 100% cotton crew-neck T-shirts in black, white, and grey.', 29.99, 100, 'AVAILABLE', 4.00, 1),
    ('30000000-0000-0000-0000-000000000004', 'Running Shoes Ultra',          'Lightweight running shoes with responsive cushioning.', 129.99, 40, 'AVAILABLE', 5.00, 1),
    ('30000000-0000-0000-0000-000000000005', 'Stainless Steel Water Bottle', 'Double-walled vacuum insulated, keeps drinks cold 24h / hot 12h.', 24.99, 200, 'AVAILABLE', 4.00, 1),
    ('30000000-0000-0000-0000-000000000006', 'JavaScript: The Good Parts',   'Classic programming book by Douglas Crockford.', 19.99, 60, 'AVAILABLE', 5.00, 1),
    ('30000000-0000-0000-0000-000000000007', 'Non-Stick Cookware Set',       '10-piece ceramic non-stick cookware set with glass lids.', 79.99, 30, 'AVAILABLE', 0.00, 0),
    ('30000000-0000-0000-0000-000000000008', 'Yoga Mat Premium',             'Extra thick 6mm exercise mat with carrying strap.', 34.99, 75, 'AVAILABLE', 0.00, 0),
    ('30000000-0000-0000-0000-000000000009', 'Wireless Charging Pad',        'Fast 15W Qi wireless charging pad, compatible with all Qi devices.', 19.99, 150, 'AVAILABLE', 0.00, 0),
    ('30000000-0000-0000-0000-000000000010', 'Leather Wallet Slim',          'Genuine leather RFID-blocking slim wallet with 8 card slots.', 39.99, 80, 'AVAILABLE', 0.00, 0),
    ('30000000-0000-0000-0000-000000000011', 'LED Desk Lamp',                'Touch-control LED desk lamp with 5 brightness levels and USB port.', 44.99, 60, 'AVAILABLE', 0.00, 0),
    ('30000000-0000-0000-0000-000000000012', 'Board Game Collection',        'Strategy board game for 2-6 players, ages 10+.', 49.99, 35, 'AVAILABLE', 5.00, 1),
    ('30000000-0000-0000-0000-000000000013', 'Face Moisturizer SPF 30',      'Daily moisturizer with sun protection, all skin types.', 15.99, 90, 'AVAILABLE', 0.00, 0),
    ('30000000-0000-0000-0000-000000000014', 'Denim Jacket Classic',         'Classic fit denim jacket with button closure.', 59.99, 45, 'AVAILABLE', 0.00, 0),
    ('30000000-0000-0000-0000-000000000015', 'Portable Bluetooth Speaker',   'Waterproof portable speaker with 12-hour playtime.', 49.99, 70, 'AVAILABLE', 0.00, 0)
ON CONFLICT (name) DO NOTHING;

-- ── Product Images ──
INSERT INTO product_images (id, image, product_id) VALUES
    ('40000000-0000-0000-0000-000000000001', 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600', '30000000-0000-0000-0000-000000000001'),
    ('40000000-0000-0000-0000-000000000002', 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=600', '30000000-0000-0000-0000-000000000002'),
    ('40000000-0000-0000-0000-000000000003', 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=600', '30000000-0000-0000-0000-000000000003'),
    ('40000000-0000-0000-0000-000000000004', 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600', '30000000-0000-0000-0000-000000000004'),
    ('40000000-0000-0000-0000-000000000005', 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=600', '30000000-0000-0000-0000-000000000005'),
    ('40000000-0000-0000-0000-000000000006', 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=600', '30000000-0000-0000-0000-000000000006'),
    ('40000000-0000-0000-0000-000000000007', 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=600', '30000000-0000-0000-0000-000000000007'),
    ('40000000-0000-0000-0000-000000000008', 'https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f?w=600', '30000000-0000-0000-0000-000000000008'),
    ('40000000-0000-0000-0000-000000000009', 'https://images.unsplash.com/photo-1586953208448-b95a79798f07?w=600', '30000000-0000-0000-0000-000000000009'),
    ('40000000-0000-0000-0000-000000000010', 'https://images.unsplash.com/photo-1627123424574-724758594e93?w=600', '30000000-0000-0000-0000-000000000010'),
    ('40000000-0000-0000-0000-000000000011', 'https://images.unsplash.com/photo-1507473885765-e6ed057ab6fe?w=600', '30000000-0000-0000-0000-000000000011'),
    ('40000000-0000-0000-0000-000000000012', 'https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?w=600', '30000000-0000-0000-0000-000000000012'),
    ('40000000-0000-0000-0000-000000000013', 'https://images.unsplash.com/photo-1556228578-0d85b1a4d571?w=600', '30000000-0000-0000-0000-000000000013'),
    ('40000000-0000-0000-0000-000000000014', 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?w=600', '30000000-0000-0000-0000-000000000014'),
    ('40000000-0000-0000-0000-000000000015', 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=600', '30000000-0000-0000-0000-000000000015')
ON CONFLICT DO NOTHING;

-- ── Product ↔ Category Associations ──
INSERT INTO product_categories (product_id, category_id) VALUES
    ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001'),
    ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000008'),
    ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001'),
    ('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000002'),
    ('30000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000005'),
    ('30000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000002'),
    ('30000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000005'),
    ('30000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000004'),
    ('30000000-0000-0000-0000-000000000006', '20000000-0000-0000-0000-000000000003'),
    ('30000000-0000-0000-0000-000000000007', '20000000-0000-0000-0000-000000000004'),
    ('30000000-0000-0000-0000-000000000008', '20000000-0000-0000-0000-000000000005'),
    ('30000000-0000-0000-0000-000000000008', '20000000-0000-0000-0000-000000000006'),
    ('30000000-0000-0000-0000-000000000009', '20000000-0000-0000-0000-000000000001'),
    ('30000000-0000-0000-0000-000000000009', '20000000-0000-0000-0000-000000000008'),
    ('30000000-0000-0000-0000-000000000010', '20000000-0000-0000-0000-000000000008'),
    ('30000000-0000-0000-0000-000000000011', '20000000-0000-0000-0000-000000000001'),
    ('30000000-0000-0000-0000-000000000011', '20000000-0000-0000-0000-000000000004'),
    ('30000000-0000-0000-0000-000000000012', '20000000-0000-0000-0000-000000000007'),
    ('30000000-0000-0000-0000-000000000013', '20000000-0000-0000-0000-000000000006'),
    ('30000000-0000-0000-0000-000000000014', '20000000-0000-0000-0000-000000000002'),
    ('30000000-0000-0000-0000-000000000015', '20000000-0000-0000-0000-000000000001'),
    ('30000000-0000-0000-0000-000000000015', '20000000-0000-0000-0000-000000000008')
ON CONFLICT DO NOTHING;

-- ── Stock & Stock Items ──
-- total_cost = SUM(quantity * purchase_price) = 32725.00
INSERT INTO stocks (id, total_cost) VALUES
    ('50000000-0000-0000-0000-000000000001', 32725.00)
ON CONFLICT DO NOTHING;

INSERT INTO stock_items (id, stock_id, product_id, quantity, purchase_price, remaining) VALUES
    ('51000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 50, 45.00, 50),
    ('51000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002', 25, 650.00, 25),
    ('51000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000003', 100, 10.00, 100),
    ('51000000-0000-0000-0000-000000000004', '50000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000004', 40, 60.00, 40),
    ('51000000-0000-0000-0000-000000000005', '50000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000005', 200, 8.00, 200),
    ('51000000-0000-0000-0000-000000000006', '50000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000006', 60, 7.00, 60),
    ('51000000-0000-0000-0000-000000000007', '50000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000007', 30, 35.00, 30),
    ('51000000-0000-0000-0000-000000000008', '50000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000008', 75, 12.00, 75),
    ('51000000-0000-0000-0000-000000000009', '50000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000009', 150, 6.00, 150),
    ('51000000-0000-0000-0000-000000000010', '50000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000010', 80, 15.00, 80),
    ('51000000-0000-0000-0000-000000000011', '50000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000011', 60, 18.00, 60),
    ('51000000-0000-0000-0000-000000000012', '50000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000012', 35, 20.00, 35),
    ('51000000-0000-0000-0000-000000000013', '50000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000013', 90, 5.00, 90),
    ('51000000-0000-0000-0000-000000000014', '50000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000014', 45, 25.00, 45),
    ('51000000-0000-0000-0000-000000000015', '50000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000015', 70, 20.00, 70)
ON CONFLICT DO NOTHING;

-- ── Banners ──
INSERT INTO banners (id, title, subtitle, image_url, link_url, display_order, active) VALUES
    ('60000000-0000-0000-0000-000000000001', 'Summer Sale', 'Up to 50% off on electronics', 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=1200', '/products?category=Electronics', 1, true),
    ('60000000-0000-0000-0000-000000000002', 'New Arrivals', 'Check out the latest fashion', 'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1200', '/products?category=Clothing', 2, true),
    ('60000000-0000-0000-0000-000000000003', 'Free Shipping', 'On orders above $50', 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=1200', '/products', 3, true)
ON CONFLICT DO NOTHING;

-- ── FAQs ──
INSERT INTO faqs (id, question, answer, display_order) VALUES
    ('70000000-0000-0000-0000-000000000001', 'How do I track my order?', 'You can track your order from the Orders page after logging in. Each order shows real-time status updates.', 1),
    ('70000000-0000-0000-0000-000000000002', 'What is your return policy?', 'We accept returns within 30 days of delivery. Items must be in original condition with tags attached.', 2),
    ('70000000-0000-0000-0000-000000000003', 'How long does shipping take?', 'Standard shipping takes 3-5 business days. Express shipping (1-2 days) is available at checkout.', 3),
    ('70000000-0000-0000-0000-000000000004', 'Do you offer international shipping?', 'Currently we ship within the country only. International shipping will be available soon.', 4)
ON CONFLICT DO NOTHING;

-- ── Blogs ──
INSERT INTO blogs (id, title, content, author, image_url, status, published_at) VALUES
    ('80000000-0000-0000-0000-000000000001', 'Top 10 Tech Gadgets of 2026', 'From wireless earbuds to smart home devices, here are the top tech gadgets that are defining 2026...', 'Tafsir Rahman', 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=800', 'PUBLISHED', NOW() - INTERVAL '5 days'),
    ('80000000-0000-0000-0000-000000000002', 'Summer Fashion Trends',       'This summer is all about bold colors and sustainable fabrics. Discover what is trending in fashion...', 'Alice Johnson', 'https://images.unsplash.com/photo-1445205170230-053b83016050?w=800', 'PUBLISHED', NOW() - INTERVAL '3 days'),
    ('80000000-0000-0000-0000-000000000003', 'Healthy Living on a Budget',  'Eating healthy does not have to break the bank. Here are practical tips for nutritious meals under $10...', 'Carol Davis', 'https://images.unsplash.com/photo-1490645935967-10de6ba17061?w=800', 'PUBLISHED', NOW() - INTERVAL '1 day')
ON CONFLICT (title) DO NOTHING;

-- ── Reviews ──
-- Only products that have reviews get rating/review_count > 0 above.
INSERT INTO reviews (id, user_id, product_id, rating, comment) VALUES
    ('90000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 5, 'Amazing sound quality! Best headphones I have ever owned.'),
    ('90000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001', 4, 'Great headphones, comfortable for long use. Battery lasts as promised.'),
    ('90000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000002', 5, 'Best phone on the market. Camera is incredible.'),
    ('90000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000003', 4, 'Soft cotton, fits perfectly. Good value for 3 shirts.'),
    ('90000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000006', 5, 'Must-read for every JavaScript developer. Timeless content.'),
    ('90000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000012', 5, 'Our family game night favorite! Highly recommended.'),
    ('90000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000005', 4, 'Keeps water cold all day. Sturdy build quality.'),
    ('90000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000004', 5, 'Super comfortable for my daily runs. Great arch support.')
ON CONFLICT (user_id, product_id) DO NOTHING;
