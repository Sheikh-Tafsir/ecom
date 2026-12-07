const {FORBIDDEN_ACCESS, SOMETHING_WENT_WRONG} = require('../utils/Messages');
const RuntimeError = require("../common/RuntimeError");
const {logger} = require("../config/logger");
const {Permission} = require("../utils/Enum");

const normalizePermissions = (user) => {
    if (!user || !user.permissions) return [];
    return Array.isArray(user.permissions) ? user.permissions : [user.permissions];
};

const hasAnyPermission = (user, allowedPermissions = []) => {
    const userPermissions = normalizePermissions(user);
    return allowedPermissions.some((permission) => userPermissions.includes(permission));
};

const isAdminUser = (user) =>
    hasAnyPermission(user, [Permission.ADMIN_ACCESS, Permission.SUPER_ADMIN_ACCESS]);

const isDeliveryUser = (user) =>
    hasAnyPermission(user, [Permission.DELIVERY_MAN_ACCESS]);

const isStaffPermissions = (permissions = []) => {
    const normalized = Array.isArray(permissions) ? permissions : [permissions];
    return [
        Permission.ADMIN_ACCESS,
        Permission.SUPER_ADMIN_ACCESS,
        Permission.DELIVERY_MAN_ACCESS,
    ].some((permission) => normalized.includes(permission));
};

const AuthorizationMiddleware = (...requiredPermissions) => {
    return async (req, res, next) => {
        try {
            const user = req.user;

            if (!user || !user.permissions) {
                return next(new RuntimeError(401, "Authentication Required"));
            }

            const userPermissions = normalizePermissions(user);
            const hasAccess = requiredPermissions.every(permission => userPermissions.includes(permission));

            if (!hasAccess) {
                return next(new RuntimeError(403, FORBIDDEN_ACCESS));
            }

            next();
        } catch (error) {
            logger.error("Permission check failed", error);
            return next(new RuntimeError(500, SOMETHING_WENT_WRONG));
        }
    };
};

AuthorizationMiddleware.requireAny = (...allowedPermissions) => {
    return async (req, res, next) => {
        try {
            const user = req.user;

            if (!user) {
                return next(new RuntimeError(401, "Authentication Required"));
            }

            if (!hasAnyPermission(user, allowedPermissions)) {
                return next(new RuntimeError(403, FORBIDDEN_ACCESS));
            }

            next();
        } catch (error) {
            logger.error("Permission check failed", error);
            return next(new RuntimeError(500, SOMETHING_WENT_WRONG));
        }
    };
};

AuthorizationMiddleware.hasAnyPermission = hasAnyPermission;
AuthorizationMiddleware.isAdminUser = isAdminUser;
AuthorizationMiddleware.isDeliveryUser = isDeliveryUser;
AuthorizationMiddleware.isStaffPermissions = isStaffPermissions;

module.exports = AuthorizationMiddleware;
