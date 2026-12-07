const CONTENT_TYPE = Object.freeze({
    TEXT: "text",
    IMAGE: "image",
    SYSTEM: "system",
});

const CHAT_TYPE = Object.freeze({
    DIRECT: "direct",
    GROUP: 'group',
    SUPPORT: 'support',
    DELIVERY: 'delivery',
});

const CHAT_STATUS = Object.freeze({
    OPEN: 'open',
    CLOSED: 'closed',
});

const CONVERSATION_EVENT_TYPE = Object.freeze({
    SUPPORT_OPENED: 'support_opened',
    SUPPORT_CLAIMED: 'support_claimed',
    SUPPORT_REASSIGNED: 'support_reassigned',
    SUPPORT_CLOSED: 'support_closed',
    SUPPORT_REOPENED: 'support_reopened',
    DELIVERY_ASSIGNED: 'delivery_assigned',
    DELIVERY_REASSIGNED: 'delivery_reassigned',
    DELIVERY_CLOSED: 'delivery_closed',
});

const CHAT_MEMBER_TYPE = Object.freeze({
    ADMIN: "admin",
    MEMBER: 'member',
});

const UserStatus = Object.freeze({
    ACTIVE: 'active',
    INACTIVE: 'inactive',
    DELETED: 'deleted',
});

const UserRole = Object.freeze({
    ADMIN: 'admin',
    SUPER_ADMIN: 'super_admin',
    USER: 'user',
});

const Permission = Object.freeze({
    SUPER_ADMIN_ACCESS: "super_admin:access",
    ADMIN_ACCESS: "admin:access",
    DELIVERY_MAN_ACCESS: "delivery_man:access",
    USER: "user:access",
});

module.exports = {
    CONTENT_TYPE,
    CHAT_TYPE,
    CHAT_STATUS,
    CONVERSATION_EVENT_TYPE,
    CHAT_MEMBER_TYPE,
    UserStatus,
    UserRole,
    Permission,
};