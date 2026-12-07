export const queryKeys = {
    banners: {
        all: ['banners'],
    },
    blogs: {
        all: ['blogs'],
        list: (filters) => ['blogs', { ...filters }],
    },
    categories: {
        all: ['categories'],
    },
    chats: {
        all: ['chats'],
        selected: (id) => ['selected_chat', id],
        supportInbox: (filter) => ['chats', 'support-inbox', filter],
    },
    faqs: {
        all: ['faqs'],
    },
    notifications: {
        all: ['notifications'],
        list: (page = 0) => ['notifications', 'list', page],
        unreadCount: ['notifications', 'unread-count'],
    },
    orders: {
        all: ['orders'],
        list: (filters) => ['orders', { ...filters }],
        detail: (id) => ['orders', id],
        payment: (id) => ['orders', id, 'payment'],
    },
    products: {
        all: ['products'],
        list: (filters) => ['products', { ...filters }],
        detail: (id) => ['products', id],
        edit: (id) => ['products', 'edit', id],
    },
    profile: {
        all: ['profile'],
    },
    reviews: {
        all: (productId) => ['reviews', productId],
        list: (productId, page) => ['reviews', productId, page],
        mine: (productId) => ['reviews', productId, 'me'],
    },
    wishlists: {
        all: ['wishlists'],
        ids: ['wishlists', 'ids'],
    },
    roles: {
        all: ['roles'],
        detail: (id) => ['roles', id],
    },
    sales: {
        all: ['sales'],
        list: (filters) => ['sales', { ...filters }],
        analytics: (filters) => ['sales', 'analytics', { ...filters }],
    },
    stockItems: {
        all: ['stockItems'],
        list: (filters) => ['stockItems', { ...filters }],
    },
    stocks: {
        all: ['stock'],
        list: (filters) => ['stock', { ...filters }],
        detail: (id) => ['stock', id],
    },
    // Alias: some components use queryKeys.stock (singular)
    get stock() { return this.stocks; },
    users: {
        all: ['users'],
        list: (filters) => ['users', { ...filters }],
        detail: (id) => ['users', id],
        deliveryMen: ['users', 'delivery-men'],
        adminStaff: ['users', 'admin-staff'],
    }
};
