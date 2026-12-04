# Missing Features & Improvement Roadmap

Comprehensive audit of features missing from the `ecom` platform across backend (`server/`, `server_chat/`), Gateway (`gateway/`), and frontend (`client/`), organized by priority and impact.

---

## 1. Make It Complete (Finish Half-Built & Backend-Only Features)

Features where UI placeholders, routes, or backend endpoints already exist without full end-to-end wiring:

- [x] **Wishlist / Favorites**
  - Both [ProductCard.jsx](../client/src/features/product/ProductCard.jsx) and [ProductDetails.jsx](../client/src/features/product/ProductDetails.jsx) render heart buttons with no `onClick` handler.
  - Needs `wishlists` table (Flyway migration), `WishlistController`/`WishlistService`, heart toggle wiring, and a dedicated `/wishlist` page.
- [x] **Category Management UI**
  - [CategoryController.java](../server/src/main/java/com/example/ecom/product/category/controller/CategoryController.java) exposes `GET`, `POST`, `PUT`, and `DELETE /categories` (and needs `@RequestBody` on write endpoints for JSON requests).
  - Needs an admin/super-admin Category Manager page (`/categories`) and navigation link.
- [x] **Product Delete & Status Management UI**
  - [ProductCard.jsx](../client/src/features/product/ProductCard.jsx) has an empty `deleteProduct` stub while `DELETE /products/{id}` exists in [ProductController.java](../server/src/main/java/com/example/ecom/product/product/controller/ProductController.java).
  - [ProductSave.jsx](../client/src/features/product/ProductSave.jsx) and `UpdateProductRequest` lack explicit `ProductStatus` (`COMING_SOON`, `AVAILABLE`, `STOCK_OUT`, `DISCONTINUED`) controls.
- [x] **Review Edit/Delete UI & Pagination**
  - [ReviewController.java](../server/src/main/java/com/example/ecom/product/review/controller/ReviewController.java) exposes `PUT /review/{id}` and `DELETE /review/{id}`, and `ReviewResponse` needs `userId` so the UI knows review ownership.
  - [ReviewCard.jsx](../client/src/features/product/ReviewCard.jsx) and [ReviewSave.jsx](../client/src/features/product/ReviewSave.jsx) only support creating a review; [ProductDetails.jsx](../client/src/features/product/ProductDetails.jsx) only loads page 0 without pagination.
  - Future enhancement: verified-buyer gating and 5★–1★ rating distribution bars.
- [x] **Order Details Timeline, Actions & Delivery Staff Flow**
  - [OrderResponse.java](../server/src/main/java/com/example/ecom/order/dto/OrderResponse.java) returns `statusHistories`, which [OrderDetails.jsx](../client/src/features/order/OrderDetails.jsx) does not render yet.
  - [OrderDetails.jsx](../client/src/features/order/OrderDetails.jsx) shows `{user?.name}` instead of `{order?.name}` for recipient, has a non-functional `Contact Support` button, and lacks Cancel / Retry bKash Payment actions directly on the detail view.
  - Delivery staff (`DELIVERY_MAN_ACCESS`) cannot view `/orders/:id` in [OrderService.findById](../server/src/main/java/com/example/ecom/order/service/OrderService.java), and [Orders.jsx](../client/src/features/order/Orders.jsx) only offers `Deliver` (missing `Returned` even though backend supports it).
  - Admin order actions in [Orders.jsx](../client/src/features/order/Orders.jsx) omit valid transitions from `OrderStatus.canTransitionTo` (e.g., `CANCELLED`, `REFUNDED`, `RETURNED` transitions).
- [x] **Admin bKash Payment Lookup & Refund UI**
  - [PaymentController.java](../server/src/main/java/com/example/ecom/payment/controller/PaymentController.java) implements `/payment/query/{paymentId}` and `/payment/refund`, but admins have no UI to inspect order payment records, query bKash status, or trigger refunds.
- [x] **Customer Order Notifications & Transactional Emails**
  - [NotificationService.java](../server/src/main/java/com/example/ecom/common/service/notification/NotificationService.java) has `sendToUser(...)` unused; customers get no live status alerts when orders change state.
  - [PaymentSuccess.jsx](../client/src/features/payment/PaymentSuccess.jsx) states *"A confirmation email has been sent to your inbox"*, while [MailService.java](../server/src/main/java/com/example/ecom/common/service/mail/MailService.java) is only invoked for signup/password-reset OTPs.
- [x] **Unreachable Change-Password Route & Dead Chat/Footer UI**
  - `/profile/change-password` exists in [App.jsx](../client/src/app/App.jsx), with no link in [Profile.jsx](../client/src/features/profile/Profile.jsx) or [NavigationBar.jsx](../client/src/common/NavigationBar.jsx).
  - [ChatInfo.jsx](../client/src/features/chats/ChatInfo.jsx) has an unwired `Mute Notifications` button and inaccurate E2E-encryption copy; [ChatList.jsx](../client/src/features/chats/ChatList.jsx) has an unwired `Delete chat` menu item.
  - [Footer.jsx](../client/src/common/Footer.jsx) has `href="#"` social links and a disabled hardcoded email input.
- [x] **Consistent Currency Formatting**
  - Storefront and admin pages mix `$`, `Tk`, `TK`, and `৳` instead of sharing a single currency formatting rule in [DisplayUtils.js](../client/src/utils/DisplayUtils.js).

---

## 2. Make It Intuitive (Shopping, Discovery, Notifications & Operations UX)

- [ ] **Shoppable Homepage & Global Search**
  - Populate [Homepage.jsx](../client/src/features/homepage/Homepage.jsx) with Featured / New Arrival / Top-Rated product carousels, category quick-browse tiles, and recent blog highlights.
  - Add a global navbar search bar with live autocomplete powered by `GET /products/search`.
- [x] **Advanced Catalog Filters & AI Natural-Language Filter Assistant**
  - Add `minPrice`, `maxPrice`, `minRating`, `inStock`, and `"Highest Rated"` (`rating,DESC`) filtering/sorting across `ProductController` / `ProductRepository` and [Products.jsx](../client/src/features/product/Products.jsx).
  - Fix default `fromDate` behavior in `ProductService.findAll` / `DateUtils.resolveDates` so products from previous years appear by default.
  - **Gemini API Product Filter Chatbot:** Natural-language assistant that translates user queries into the system's exact search/filter options (`search`, `category`, `sort`, `minPrice`, `maxPrice`, `minRating`, `inStock`).
- [ ] **Cart Sync, Express Checkout & Saved Addresses**
  - Server-side cart synchronization with price/stock revalidation on load.
  - Slide-over mini-cart drawer and **Buy Now** express flow.
  - Saved shipping addresses & phone numbers on user profiles for faster checkout.
  - Shipping fee tiers, tax calculation, promo/coupon code engine, and downloadable/printable PDF order invoices.
- [ ] **Persisted Notification Center**
  - Notification bell + unread badge + persistent notification inbox in [NavigationBar.jsx](../client/src/common/NavigationBar.jsx) rather than transient toasts only.
- [ ] **True Server-Side Admin Analytics & Stock Batch Editing**
  - Replace page-scoped metrics in [Sales.jsx](../client/src/features/sale/Sales.jsx) with server-aggregated KPIs, revenue/profit time-series charts, order funnels, and low-stock alerts.
  - Expose UI forms for the existing edit/adjust endpoints in [StockController.java](../server/src/main/java/com/example/ecom/product/stock/controller/StockController.java).
  - Replace full-screen `PageLoadingOverlay` spinners on list/filter changes with inline skeleton loaders.

---

## 3. Make It Interesting (Engagement, Live Commerce & Differentiation)

- [ ] **Commerce-Integrated Chat & Live Support**
  - "Chat with Support" button that auto-routes customers to an admin/support agent, plus ability to attach/embed Product cards or Order cards directly in chat threads.
  - Fix group-chat user picker ([UserSelectorDialog.jsx](../client/src/features/chats/UserSelectorDialog.jsx)) so non-admin users can search active users via `/users/search` instead of admin-only `/users`.
  - Chat enhancements: message edit/delete, emoji reactions & replies, in-chat search, image lightbox preview, failed-message retry, and non-image file attachments.
- [ ] **Product Variants, Discounts & Flash Deals**
  - Multi-option variants/SKUs (size, color, specs) with per-variant pricing and inventory.
  - Compare-at pricing (`% OFF` badges) and scheduled flash deals tied to homepage banners.
- [ ] **Personalized Recommendations & Back-in-Stock Alerts**
  - "Related Products", "Customers Also Bought" (from `order_items` co-occurrence), and "Recently Viewed" sections.
  - "Notify Me When Available" subscriptions for `STOCK_OUT` / `COMING_SOON` items leveraging existing Socket.IO + Redis Pub/Sub + `MailService`.
- [ ] **One-Click Reorder, Post-Delivery Returns & Public Product Q&A**
  - "Buy Again" action on completed/delivered orders.
  - Customer post-delivery return/refund request flow with reason and photo proof.
  - Public Q&A tab on [ProductDetails.jsx](../client/src/features/product/ProductDetails.jsx).
