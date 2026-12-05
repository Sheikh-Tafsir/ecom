import {jwtDecode} from 'jwt-decode';
import {PERMISSION} from '@/constants/auth.constants';

let accessToken = null;
const authListeners = new Set();

// UX-only flag: signals a likely valid session so we attempt a silent token
// refresh on load. Not a security control — the real token is in-memory only.
const SESSION_HINT = import.meta.env.VITE_SESSION_HINT_KEY || "ecom_has_session";

export const subscribeAuthChange = (listener) => {
    authListeners.add(listener);
    return () => authListeners.delete(listener);
};

export const saveAccessToken = (token) => {
    accessToken = token;
    if (token) {
        localStorage.setItem(SESSION_HINT, "true");
    }
    const decoded = token ? jwtDecode(token) : null;
    authListeners.forEach((listener) => listener(decoded));
    return decoded;
}

export const hasSessionHint = () => {
    return localStorage.getItem(SESSION_HINT) == "true";
}

export const getAccessToken = () => {
    return accessToken;
}

export const removeAccessToken = () => {
    accessToken = null;
    localStorage.removeItem(SESSION_HINT);
    authListeners.forEach((listener) => listener(null));
}

export const removeCart = () => {
    localStorage.removeItem(import.meta.env.VITE_LOCAL_STORAGE_CART_KEY);
}

const getUserPermissions = (user) => {
    const permissions = user?.permissions;
    if (!permissions) return [];

    if (Array.isArray(permissions)) {
        return permissions;
    }

    if (typeof permissions == "string") {
        return permissions.split(/[\s,]+/).map(p => p.trim()).filter(Boolean);
    }

    return [];
};

export const hasPermission = (user, allowedPermissions) => {
    const permissions = getUserPermissions(user);

    if (Array.isArray(allowedPermissions)) {
        return allowedPermissions.some(p => permissions.includes(p));
    }

    return permissions.includes(allowedPermissions);
};

export const isAdmin = (user) => hasPermission(user, [PERMISSION.ADMIN_ACCESS, PERMISSION.SUPER_ADMIN_ACCESS]);
