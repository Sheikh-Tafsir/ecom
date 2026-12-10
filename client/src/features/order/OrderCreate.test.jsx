import {describe, it, expect, vi, beforeEach} from "vitest";
import {render, screen, fireEvent, waitFor} from "@testing-library/react";
import {MemoryRouter} from "react-router-dom";

const {mockPickState} = vi.hoisted(() => ({
    mockPickState: {clickCount: 0},
}));

vi.mock("@/store/useUserStore", () => ({
    useUserStore: () => ({
        user: {id: "cust-1", name: "Alice Customer", email: "alice@example.com"},
    }),
}));

vi.mock("@/store/useCartStore", () => ({
    useCartStore: () => ({
        cart: [
            {
                productId: "prod-1",
                name: "Cotton Shirt",
                price: 900,
                quantity: 1,
                image: "",
            },
        ],
        getCartTotal: () => 900,
        clearCart: vi.fn(),
    }),
}));

vi.mock("./hooks/useOrders", () => ({
    removeAllIdempotencyKeys: vi.fn(),
    removeOrderIdempotencyKey: vi.fn(),
    useCreateOrder: () => ({
        mutate: vi.fn(),
        isPending: false,
    }),
}));

vi.mock("@/components/common/map/LocationPickerMap", () => ({
    default: ({onChange, onAddressSuggested}) => (
        <button
            type="button"
            onClick={() => {
                mockPickState.clickCount += 1;
                const n = mockPickState.clickCount;
                onChange?.({lat: 23.7 + n * 0.01, lng: 90.3 + n * 0.01});
                onAddressSuggested?.(`Picked Road ${n}, Dhanmondi, Dhaka`);
            }}
        >
            Pick Map Spot
        </button>
    ),
}));

import OrderCreate from "./OrderCreate";

describe("OrderCreate map address sync", () => {
    beforeEach(() => {
        mockPickState.clickCount = 0;
    });

    it("updates Street Address on multiple map picks until manually edited, then offers Use This Address", async () => {
        render(
            <MemoryRouter future={{v7_relativeSplatPath: true, v7_startTransition: true}}>
                <OrderCreate/>
            </MemoryRouter>
        );

        const addressInput = screen.getByLabelText(/street address/i);
        const pickButton = screen.getByRole("button", {name: /pick map spot/i});

        // 1st click auto-fills address
        fireEvent.click(pickButton);
        expect(addressInput).toHaveValue("Picked Road 1, Dhanmondi, Dhaka");

        // 2nd click updates the auto-filled address cleanly instead of staying locked on 1st
        fireEvent.click(pickButton);
        await waitFor(() => {
            expect(addressInput).toHaveValue("Picked Road 2, Dhanmondi, Dhaka");
        });

        // Manual edit preserves custom user input and surfaces optional pin suggestion button
        fireEvent.change(addressInput, {target: {value: "House 99 Custom Street, Dhaka"}});
        fireEvent.click(pickButton);
        expect(addressInput).toHaveValue("House 99 Custom Street, Dhaka");

        const useBtn = await screen.findByRole("button", {name: /use this address/i});
        fireEvent.click(useBtn);
        expect(addressInput).toHaveValue("Picked Road 3, Dhanmondi, Dhaka");
    });
});
