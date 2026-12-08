/**
 * Centralized display-value safety utilities.
 *
 * Use these in JSX instead of sprinkling `?? 0` / `|| "-"` everywhere.
 * They guard against null, undefined, and (for text) empty-string values
 * so the UI never renders the word "undefined" or shows `$NaN`.
 */

/**
 * Safe text display — returns fallback for null / undefined / empty-string.
 * @param {*} value
 * @param {string} fallback
 * @returns {string}
 *
 * @example <span>{text(user.name)}</span>          // "-" if missing
 * @example <span>{text(user.name, "Unknown")}</span>
 */
export const text = (value, fallback = "-") =>
    value != null && value !== "" ? value : fallback;

/**
 * Safe numeric display — returns fallback for null / undefined / NaN.
 * @param {*} value
 * @param {number} fallback
 * @returns {number}
 *
 * @example <span>{num(item.quantity)} Left</span>
 */
export const num = (value, fallback = 0) => {
    const n = Number(value);
    return value != null && !Number.isNaN(n) ? n : fallback;
};

export const CURRENCY_SYMBOL = "৳";

/**
 * Safe price display — "৳12.50" or "৳0.00".
 * @param {*} value
 * @param {string} currency  symbol prepended
 * @param {number} decimals  decimal places (default 2)
 * @returns {string}
 *
 * @example <span>{price(item.totalPrice)}</span>      // "৳0.00"
 * @example <span>{price(item.profit, "৳")}</span>     // "৳450.00"
 */
export const price = (value, currency = CURRENCY_SYMBOL, decimals = 2) => {
    const n = Number(value);
    const safe = value != null && !Number.isNaN(n) ? n : 0;
    return `${currency}${safe.toFixed(decimals)}`;
};

const CLOUDINARY_UPLOAD_RE = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.*)$/;

/**
 * Inserts responsive Cloudinary CDN resize/format transforms (`w_<width>,c_limit,q_auto,f_auto`)
 * when the URL points to Cloudinary and has no existing width transform.
 * Leaves Supabase, relative, data, and blob URLs untouched.
 *
 * @param {*} url
 * @param {number} [width]
 * @returns {*}
 */
export const optimizeImageUrl = (url, width) => {
    if (!url || typeof url !== "string" || !width || width <= 0) {
        return url;
    }
    const match = CLOUDINARY_UPLOAD_RE.exec(url);
    if (!match) {
        return url;
    }
    const [, prefix, rest] = match;
    if (/^([^/]*,)?w_\d+/.test(rest)) {
        return url;
    }
    return `${prefix}w_${Math.round(width)},c_limit,q_auto,f_auto/${rest}`;
};

/**
 * Safe image src — returns a placeholder when the URL is falsy.
 * @param {*} url
 * @param {string} fallback
 * @returns {string}
 *
 * @example <img src={img(product.image)} />
 */
export const img = (url, fallback = "/placeholder.svg") =>
    url || fallback;

/**
 * Safe alt text for images.
 * @param {*} value
 * @param {string} fallback
 * @returns {string}
 *
 * @example <img alt={alt(item.productName)} />
 */
export const alt = (value, fallback = "Image") =>
    value != null && value !== "" ? String(value) : fallback;

/**
 * Safe string for .toLowerCase() / .includes() etc. — prevents TypeError.
 * @param {*} value
 * @returns {string}
 *
 * @example user.filter(u => str(u.name).toLowerCase().includes(term))
 */
export const str = (value) =>
    value != null ? String(value) : "";

/**
 * Extract uppercase initials from a user or courier name for avatar fallbacks.
 * @param {*} name
 * @param {string} fallback
 * @returns {string}
 */
export const getUserInitials = (name, fallback = "U") => {
    const cleaned = typeof name === "string" ? name.trim() : "";
    if (!cleaned) return fallback;
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length === 1) {
        return parts[0].slice(0, 1).toUpperCase();
    }
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};
