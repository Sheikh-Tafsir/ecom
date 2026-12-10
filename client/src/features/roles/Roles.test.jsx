import {describe, it, expect, vi, beforeEach} from "vitest";
import {render, screen} from "@testing-library/react";
import {MemoryRouter, Route, Routes} from "react-router-dom";
import {QueryClient, QueryClientProvider} from "@tanstack/react-query";

import Roles from "./Roles";
import RoleSave from "./RoleSave";

if (!globalThis.ResizeObserver) {
    globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
    };
}

const {mockGet, mockPost, mockPut, mockDelete, mockToastify} = vi.hoisted(() => ({
    mockGet: vi.fn(),
    mockPost: vi.fn(),
    mockPut: vi.fn(),
    mockDelete: vi.fn(),
    mockToastify: vi.fn(),
}));

vi.mock("@/services/http/Axios", () => ({
    AuthenticatedAxios: {
        get: mockGet,
        post: mockPost,
        put: mockPut,
        delete: mockDelete,
    },
}));

vi.mock("@/common/toastify.js", () => ({
    toastify: mockToastify,
}));

const renderWithRouter = (initialEntry, element, path) => {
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
                    <Route path={path} element={element}/>
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>
    );
};

describe("Roles and RoleSave crash resilience", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("renders system and custom roles without crashing", async () => {
        mockGet.mockResolvedValueOnce({
            data: {
                data: [
                    {id: "role-1", name: "Super Admin", permissions: ["super_admin:access"]},
                    {id: "role-2", name: "Support Lead", permissions: ["admin:access"]},
                    {id: "role-3", name: "User", permissions: []},
                ],
            },
        });

        renderWithRouter("/roles", <Roles/>, "/roles");

        expect(await screen.findByText("Super Admin")).toBeInTheDocument();
        expect(screen.getByText("Support Lead")).toBeInTheDocument();
        expect(screen.getByText("Standard customer access")).toBeInTheDocument();
        expect(screen.getByRole("button", {name: "Delete Support Lead"})).toBeInTheDocument();
    });

    it("handles non-array role responses defensively without crashing", async () => {
        mockGet.mockResolvedValueOnce({
            data: {data: null},
        });

        renderWithRouter("/roles", <Roles/>, "/roles");

        expect(await screen.findByText("No roles found")).toBeInTheDocument();
    });

    it("renders RoleSave create and edit routes defensively even on unexpected permission payloads", async () => {
        mockGet.mockImplementation((url) => {
            if (url === "/roles/permissions") {
                return Promise.resolve({data: {data: {unexpected: "object"}}});
            }
            if (url === "/roles/role-1") {
                return Promise.resolve({
                    data: {data: {id: "role-1", name: "Super Admin", permissions: null}},
                });
            }
            return Promise.resolve({data: {data: []}});
        });

        renderWithRouter("/roles/role-1/edit", <RoleSave/>, "/roles/:id/edit");

        expect(await screen.findByRole("heading", {name: "Edit Role"})).toBeInTheDocument();
        expect(screen.getByDisplayValue("Super Admin")).toBeInTheDocument();
    });
});
