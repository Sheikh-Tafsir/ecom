export const CHUNK_RELOAD_KEY = "ecom_chunk_reload_at";
export const CHUNK_RELOAD_WINDOW_MS = 15000;
const WINDOW_NAME_PREFIX = "__ecom_chunk_reload_at:";

const readReloadTimestamp = () => {
    try {
        const raw = window.sessionStorage?.getItem(CHUNK_RELOAD_KEY);
        if (raw != null) {
            const parsed = Number(raw);
            return Number.isFinite(parsed) ? parsed : 0;
        }
        return 0;
    } catch {
        try {
            const winName = String(window.name || "");
            if (winName.startsWith(WINDOW_NAME_PREFIX)) {
                const parsed = Number(winName.slice(WINDOW_NAME_PREFIX.length));
                return Number.isFinite(parsed) ? parsed : 0;
            }
        } catch {
            return null;
        }
        return 0;
    }
};

const writeReloadTimestamp = (timestamp) => {
    try {
        window.sessionStorage.setItem(CHUNK_RELOAD_KEY, String(timestamp));
        return true;
    } catch {
        try {
            window.name = `${WINDOW_NAME_PREFIX}${timestamp}`;
            return window.name === `${WINDOW_NAME_PREFIX}${timestamp}`;
        } catch {
            return false;
        }
    }
};

/**
 * Triggers at most one page reload within CHUNK_RELOAD_WINDOW_MS when a lazy chunk
 * or preloaded stylesheet fails to load. Returns true only when reloading.
 */
export const tryTriggerChunkReload = (event = null, now = Date.now()) => {
    const lastReload = readReloadTimestamp();
    if (lastReload === null) {
        return false;
    }
    if (lastReload && now - lastReload <= CHUNK_RELOAD_WINDOW_MS) {
        return false;
    }
    if (!writeReloadTimestamp(now)) {
        return false;
    }
    event?.preventDefault?.();
    window.location.reload();
    return true;
};

export const waitMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
