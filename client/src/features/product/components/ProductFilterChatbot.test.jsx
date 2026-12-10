import {QueryClient, QueryClientProvider} from "@tanstack/react-query";
import {render, screen, waitFor} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {beforeEach, describe, expect, it, vi} from "vitest";
import ProductFilterChatbot from "./ProductFilterChatbot";
import {PublicAxios} from "@/services/http/Axios";

vi.mock("@/services/http/Axios", () => ({
    PublicAxios: {
        post: vi.fn(),
    },
}));

vi.mock("@/common/toastify.js", () => ({
    toastify: vi.fn(),
}));

describe("ProductFilterChatbot", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("renders launcher when closed and sends natural-language query to filter assistant", async () => {
        const user = userEvent.setup();
        const onOpenChange = vi.fn();
        const onApplyFilters = vi.fn();

        const {rerender} = render(
            <QueryClientProvider client={new QueryClient()}>
                <ProductFilterChatbot
                    isOpen={false}
                    onOpenChange={onOpenChange}
                    currentFilters={{search: "", category: ""}}
                    onApplyFilters={onApplyFilters}
                />
            </QueryClientProvider>
        );

        await user.click(screen.getByRole("button", {name: /open ai chatbot/i}));
        expect(onOpenChange).toHaveBeenCalledWith(true);

        const suggestedFilters = {
            search: "headphones",
            category: "Electronics",
            sort: "price,ASC",
            minPrice: null,
            maxPrice: 2000,
            minRating: 4,
            inStock: true,
        };

        PublicAxios.post.mockResolvedValueOnce({
            data: {
                data: {
                    reply: "Filtered Electronics headphones under 2000 with 4+ rating.",
                    filters: suggestedFilters,
                    appliedLabels: [
                        'Search: "headphones"',
                        "Category: Electronics",
                        "Max Price: ৳2000",
                    ],
                    matchingCount: 3,
                    usedAi: true,
                },
            },
        });

        rerender(
            <QueryClientProvider client={new QueryClient()}>
                <ProductFilterChatbot
                    isOpen={true}
                    onOpenChange={onOpenChange}
                    currentFilters={{search: "", category: ""}}
                    onApplyFilters={onApplyFilters}
                />
            </QueryClientProvider>
        );

        await user.type(screen.getByLabelText("Filter prompt"), "headphones under 2000 4+ stars");
        await user.click(screen.getByRole("button", {name: /send filter prompt/i}));

        await waitFor(() => {
            expect(PublicAxios.post).toHaveBeenCalledWith("/products/assistant/filter", {
                message: "headphones under 2000 4+ stars",
                currentFilters: {
                    search: null,
                    category: null,
                    sort: null,
                    minPrice: null,
                    maxPrice: null,
                    minRating: null,
                    inStock: null,
                },
            });
        });

        expect(await screen.findByText(/Filtered Electronics headphones/i)).toBeInTheDocument();
        expect(screen.getByText("Category: Electronics")).toBeInTheDocument();
        expect(screen.getByText(/3 matches/i)).toBeInTheDocument();
        expect(onApplyFilters).toHaveBeenCalledWith(suggestedFilters);

        await user.click(screen.getByRole("button", {name: /apply filters/i}));
        expect(onApplyFilters).toHaveBeenCalledTimes(2);
    });

    it("renders Q&A replies without triggering onApplyFilters or showing empty Apply Filters bar when applyFilters is false", async () => {
        const user = userEvent.setup();
        const onApplyFilters = vi.fn();

        PublicAxios.post.mockResolvedValueOnce({
            data: {
                data: {
                    reply: "We support Cash on Delivery and bKash payments during checkout.",
                    filters: null,
                    appliedLabels: [],
                    matchingCount: 0,
                    usedAi: true,
                    applyFilters: false,
                },
            },
        });

        render(
            <QueryClientProvider client={new QueryClient()}>
                <ProductFilterChatbot
                    isOpen={true}
                    onOpenChange={vi.fn()}
                    currentFilters={{search: "shirt", category: ""}}
                    onApplyFilters={onApplyFilters}
                />
            </QueryClientProvider>
        );

        await user.type(screen.getByLabelText("Filter prompt"), "what payment methods do you accept?");
        await user.click(screen.getByRole("button", {name: /send filter prompt/i}));

        expect(await screen.findByText(/Cash on Delivery and bKash/i)).toBeInTheDocument();
        expect(onApplyFilters).not.toHaveBeenCalled();
        expect(screen.queryByRole("button", {name: /apply filters/i})).not.toBeInTheDocument();
    });
});
