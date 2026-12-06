import {describe, expect, it} from "vitest";
import {optimizeImageUrl} from "./DisplayUtils";

describe("DisplayUtils optimizeImageUrl", () => {
    it("injects Cloudinary width and auto format transforms cleanly", () => {
        const raw = "https://res.cloudinary.com/demo/image/upload/v170000/ecom/product.jpg";
        expect(optimizeImageUrl(raw, 480)).toBe(
            "https://res.cloudinary.com/demo/image/upload/w_480,c_limit,q_auto,f_auto/v170000/ecom/product.jpg"
        );
    });

    it("leaves existing width transforms, Supabase URLs, and relative URLs untouched", () => {
        const transformed = "https://res.cloudinary.com/demo/image/upload/w_300,c_fill/sample.jpg";
        const supabase = "https://xyz.supabase.co/storage/v1/object/public/img/a.png";
        expect(optimizeImageUrl(transformed, 480)).toBe(transformed);
        expect(optimizeImageUrl(supabase, 480)).toBe(supabase);
        expect(optimizeImageUrl("/placeholder.svg", 480)).toBe("/placeholder.svg");
    });
});
