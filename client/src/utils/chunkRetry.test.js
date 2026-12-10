import {describe, it, expect, vi, beforeEach, afterEach} from "vitest";
import {CHUNK_RELOAD_KEY, CHUNK_RELOAD_WINDOW_MS, tryTriggerChunkReload} from "./chunkRetry";

describe("chunkRetry", () => {
    let originalReload;
    let originalName;

    beforeEach(() => {
        sessionStorage.clear();
        originalName = window.name;
        window.name = "";
        originalReload = window.location.reload;
        Object.defineProperty(window, "location", {
            configurable: true,
            value: {...window.location, reload: vi.fn()},
        });
    });

    afterEach(() => {
        vi.restoreAllMocks();
        window.name = originalName;
        Object.defineProperty(window, "location", {
            configurable: true,
            value: {...window.location, reload: originalReload},
        });
    });

    it("triggers at most one reload within the cooldown window and prevents default only when reloading", () => {
        const event1 = {preventDefault: vi.fn()};
        const now = 100000;

        expect(tryTriggerChunkReload(event1, now)).toBe(true);
        expect(event1.preventDefault).toHaveBeenCalledTimes(1);
        expect(window.location.reload).toHaveBeenCalledTimes(1);
        expect(sessionStorage.getItem(CHUNK_RELOAD_KEY)).toBe(String(now));

        const event2 = {preventDefault: vi.fn()};
        expect(tryTriggerChunkReload(event2, now + 5000)).toBe(false);
        expect(event2.preventDefault).not.toHaveBeenCalled();
        expect(window.location.reload).toHaveBeenCalledTimes(1);

        const event3 = {preventDefault: vi.fn()};
        expect(tryTriggerChunkReload(event3, now + CHUNK_RELOAD_WINDOW_MS + 1)).toBe(true);
        expect(window.location.reload).toHaveBeenCalledTimes(2);
    });

    it("falls back to window.name safely when sessionStorage throws without infinite looping", () => {
        vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
            throw new DOMException("Blocked", "SecurityError");
        });
        vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
            throw new DOMException("Blocked", "SecurityError");
        });

        const now = 500000;
        expect(tryTriggerChunkReload(null, now)).toBe(true);
        expect(window.location.reload).toHaveBeenCalledTimes(1);

        // Second call within cooldown reads window.name and skips reload
        expect(tryTriggerChunkReload(null, now + 1000)).toBe(false);
        expect(window.location.reload).toHaveBeenCalledTimes(1);
    });
});
