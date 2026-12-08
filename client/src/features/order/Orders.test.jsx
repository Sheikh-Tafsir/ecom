import {describe, it, expect, vi, beforeEach} from "vitest";
import {render, screen, fireEvent, waitFor} from "@testing-library/react";
import {MemoryRouter, Route, Routes} from "react-router-dom";
import {QueryClient, QueryClientProvider} from "@tanstack/react-query";

import Orders from "./Orders";
import {PERMISSION} from "@/constants/auth.constants";
import {ORDER_STATUS, getValidAdminOrderTransitions} from "@/constants/order.constants";
import {useUserStore} from "@/store/useUserStore";

if (!Element.prototype.hasPointerCapture) {
    Element.prototype.hasPointerCapture = () => false;
}
if (!Element.prototype.setPointerCapture) {
    Element.prototype.setPointerCapture = () => {};
}
if (!Element.prototype.releasePointerCapture) {
    Element.prototype.releasePointerCapture = () => {};
}
if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => {};
}

const {mockGet} = vi.hoisted(() => ({
    mockGet: vi.fn(),
}));

vi.mock("@/services/http/Axios", () => ({
    AuthenticatedAxios: {
        get: mockGet,
        post: vi.fn(),
        put: vi.fn(),
        patch: vi.fn(),
    },
}));

vi.mock("@/common/toastify.js", () => ({
    toastify: vi.fn(),
}));

const renderOrders = () => {
    const queryClient = new QueryClient({
        defaultOptions: {
            queries: {retry: false},
        },
    });

    return render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter
                initialEntries={["/orders"]}
                future={{v7_relativeSplatPath: true, v7_startTransition: true}}
            >
                <Routes>
                    <Route path="/orders" element={<Orders/>}/>
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>
    );
};

describe("Orders filter bar", () => {
    beforeEach(() => {
        mockGet.mockReset();
        useUserStore.setState({
            user: {
                id: "admin-1",
                name: "Admin User",
                permissions: [PERMISSION.SUPER_ADMIN_ACCESS],
            },
            socket: null,
            isAuthenticated: true,
        });
        mockGet.mockResolvedValue({
            data: {
                data: {
                    content: [
                        {
                            id: "ord-1",
                            userName: "Jane Customer",
                            totalPrice: 500,
                            createdAt: "2026-12-01T10:00:00Z",
                            paymentMethod: "Cash on Delivery",
                            paid: false,
                            status: ORDER_STATUS.PENDING,
                        },
                    ],
                    totalPages: 1,
                    totalElements: 1,
                },
            },
        });
    });

    it("keeps All Status active instead of snapping back to Pending", async () => {
        renderOrders();

        expect(await screen.findByText("Jane Customer")).toBeInTheDocument();

        const trigger = screen.getByRole("combobox");
        fireEvent.click(trigger);
        fireEvent.click(await screen.findByRole("option", {name: "All Status"}));
        fireEvent.click(screen.getByRole("button", {name: /apply filters/i}));

        await waitFor(() => {
            expect(mockGet).toHaveBeenCalledWith(
                "/orders",
                expect.objectContaining({
                    params: expect.objectContaining({
                        status: undefined,
                    }),
                })
            );
        });
        expect(trigger).toHaveTextContent("All Status");
    });

    it("returns strictly valid admin order transitions by status and payment state", async () => {
        expect(getValidAdminOrderTransitions({status: ORDER_STATUS.PENDING, paid: false}).map((a) => a.status))
            .toEqual([ORDER_STATUS.ACCEPTED, ORDER_STATUS.REJECTED]);

        expect(getValidAdminOrderTransitions({status: ORDER_STATUS.ACCEPTED, paid: false, deliveryManId: null}).map((a) => a.status))
            .toEqual([ORDER_STATUS.REJECTED]);

        expect(getValidAdminOrderTransitions({status: ORDER_STATUS.ACCEPTED, paid: false, deliveryManId: "c-1"}).map((a) => a.status))
            .toEqual([ORDER_STATUS.SHIPPED, ORDER_STATUS.REJECTED]);

        expect(getValidAdminOrderTransitions({status: ORDER_STATUS.SHIPPED, paid: false}).map((a) => a.status))
            .toEqual([ORDER_STATUS.DELIVERED, ORDER_STATUS.LOST, ORDER_STATUS.RETURNED]);

        expect(getValidAdminOrderTransitions({status: ORDER_STATUS.DELIVERED, paid: true}).map((a) => a.status))
            .toEqual([ORDER_STATUS.COMPLETED]);

        expect(getValidAdminOrderTransitions({status: ORDER_STATUS.RETURNED, paid: false}))
            .toEqual([]);

        expect(getValidAdminOrderTransitions({status: ORDER_STATUS.RETURNED, paid: true}).map((a) => a.status))
            .toEqual([ORDER_STATUS.REFUNDED]);

        expect(getValidAdminOrderTransitions({status: ORDER_STATUS.COMPLETED, paid: true}))
            .toEqual([]);
    });

    it("hides Actions button when an order has no valid admin actions (unpaid Returned or Completed)", async () => {
        mockGet.mockResolvedValue({
            data: {
                data: {
                    content: [
                        {
                            id: "ord-unpaid-returned",
                            userName: "Unpaid Return Customer",
                            totalPrice: 500,
                            createdAt: "2026-12-01T10:00:00Z",
                            paymentMethod: "Cash On Delivery",
                            paid: false,
                            status: ORDER_STATUS.RETURNED,
                        },
                        {
                            id: "ord-completed",
                            userName: "Completed Customer",
                            totalPrice: 700,
                            createdAt: "2026-12-01T09:00:00Z",
                            paymentMethod: "Bkash",
                            paid: true,
                            status: ORDER_STATUS.COMPLETED,
                        },
                    ],
                    totalPages: 1,
                    totalElements: 2,
                },
            },
        });

        renderOrders();

        expect(await screen.findByText("Unpaid Return Customer")).toBeInTheDocument();
        expect(screen.getByText("Completed Customer")).toBeInTheDocument();
        expect(screen.queryByRole("button", {name: /^Actions$/i})).not.toBeInTheDocument();
    });
});
