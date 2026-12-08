import {describe, it, expect, vi, beforeEach} from "vitest";
import {render, screen, fireEvent, waitFor} from "@testing-library/react";
import {MemoryRouter, Route, Routes} from "react-router-dom";
import {QueryClient, QueryClientProvider} from "@tanstack/react-query";

import Sales from "./Sales";

if (!globalThis.ResizeObserver) {
    globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
    };
}

const {mockGet, mockPost, mockToastify} = vi.hoisted(() => ({
    mockGet: vi.fn(),
    mockPost: vi.fn(),
    mockToastify: vi.fn(),
}));

vi.mock("@/services/http/Axios", () => ({
    AuthenticatedAxios: {
        get: mockGet,
        post: mockPost,
    },
}));

vi.mock("@/common/toastify.js", () => ({
    toastify: mockToastify,
}));

const renderSales = (initialEntry = "/sales") => {
    const queryClient = new QueryClient({
        defaultOptions: {
            queries: {retry: false},
        },
    });

    return render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter
                initialEntries={[initialEntry]}
                future={{v7_relativeSplatPath: true, v7_startTransition: true}}
            >
                <Routes>
                    <Route path="/sales" element={<Sales/>}/>
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>
    );
};

const sampleLedgerPage = {
    content: [
        {
            id: "sale-1",
            productName: "Mechanical Keyboard",
            quantity: 3,
            profit: 1200,
            createdAt: "2026-12-01T10:00:00Z",
        },
    ],
    totalPages: 1,
    totalElements: 1,
};

const sampleAnalytics = {
    totalRevenue: 4500,
    totalProfit: 1200,
    unitsSold: 3,
    avgProfit: 400,
    lowStockCount: 0,
    profitTimeline: [],
    topProfitProducts: [],
    orderFunnel: [],
    lowStockAlerts: [],
};

describe("Sales", () => {
    beforeEach(() => {
        mockGet.mockReset();
        mockPost.mockReset();
        mockToastify.mockReset();
    });

    it("loads sales ledger and analytics and validates reversed date ranges", async () => {
        mockGet.mockImplementation((url) => {
            if (url === "/sales/analytics") {
                return Promise.resolve({data: {data: sampleAnalytics}});
            }
            return Promise.resolve({data: {data: sampleLedgerPage}});
        });

        renderSales();

        expect(await screen.findByText("Mechanical Keyboard")).toBeInTheDocument();
        expect(screen.getByText(/3 units/i)).toBeInTheDocument();

        const initialCallCount = mockGet.mock.calls.length;

        fireEvent.change(screen.getByLabelText("From Date"), {target: {value: "2026-12-05"}});
        fireEvent.change(screen.getByLabelText("To Date"), {target: {value: "2026-12-01"}});
        fireEvent.click(screen.getByRole("button", {name: /apply filters/i}));

        expect(await screen.findByText("From Date cannot be after To Date")).toBeInTheDocument();
        expect(mockGet.mock.calls.length).toBe(initialCallCount);
    });

    it("displays backend error and clears it when Reset Filters restores a working view", async () => {
        let shouldFail = true;
        mockGet.mockImplementation((url) => {
            if (url === "/sales/analytics") {
                return Promise.resolve({data: {data: sampleAnalytics}});
            }
            if (shouldFail) {
                return Promise.reject({
                    response: {data: {message: "Something went wrong"}},
                });
            }
            return Promise.resolve({data: {data: sampleLedgerPage}});
        });

        renderSales("/sales?productName=broken");

        expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
        await waitFor(() => {
            expect(mockToastify).toHaveBeenCalled();
        });

        shouldFail = false;
        fireEvent.click(screen.getByRole("button", {name: /reset filters/i}));

        await waitFor(() => {
            expect(screen.queryByText("Something went wrong")).not.toBeInTheDocument();
        });
        expect(await screen.findByText("Mechanical Keyboard")).toBeInTheDocument();
    });
});
