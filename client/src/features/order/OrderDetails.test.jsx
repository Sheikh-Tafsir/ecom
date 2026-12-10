import {describe, it, expect, vi, beforeEach} from 'vitest';
import {render, screen, waitFor, fireEvent, renderHook, act} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import OrderDetails from './OrderDetails';
import {useOrderDetails} from './hooks/useOrderDetails';
import {queryKeys} from '@/services/reactQuery/queryKeys';
import {PERMISSION} from '@/constants/auth.constants';

const {mockGet, mockPost, mockPatch, mockStoreState} = vi.hoisted(() => ({
    mockGet: vi.fn(),
    mockPost: vi.fn(),
    mockPatch: vi.fn(),
    mockStoreState: {
        user: null,
        socket: null,
    },
}));

vi.mock('@/services/http/Axios', () => ({
    AuthenticatedAxios: {
        get: mockGet,
        post: mockPost,
        patch: mockPatch,
        put: vi.fn(),
    },
}));

vi.mock('@/services/http/Axios.js', () => ({
    AuthenticatedAxios: {
        get: mockGet,
        post: mockPost,
        patch: mockPatch,
        put: vi.fn(),
    },
}));

vi.mock('@/store/useUserStore', () => ({
    useUserStore: (selector) => (selector ? selector(mockStoreState) : mockStoreState),
}));

vi.mock('@/common/toastify.js', () => ({
    toastify: vi.fn(),
}));

vi.mock('./hooks/useOrderTracking', () => ({
    useOrderTracking: () => ({
        courierLocation: null,
        myPosition: null,
        isLocating: false,
        isRealtimeConnected: false,
        isSharingGps: false,
        isSimulating: false,
        isSendingLocation: false,
        locationError: null,
        requestMyPosition: vi.fn(),
        toggleGps: vi.fn(),
        toggleSimulate: vi.fn(),
    }),
}));

vi.mock('@/components/common/map/LiveDeliveryMap', () => ({
    default: () => <div data-testid="live-delivery-map"/>,
}));

vi.mock('./components/OrderStatusTimeline', () => ({
    default: () => <div data-testid="order-status-timeline"/>,
}));

vi.mock('./components/OrderAdminPaymentCard', () => ({
    default: () => <div data-testid="order-admin-payment-card"/>,
}));

vi.mock('./components/AssignCourierDialog', () => ({
    default: () => null,
}));

const sampleOrder = {
    id: 'order-1',
    userId: 'cust-1',
    userName: 'Alice Customer',
    deliveryManId: 'courier-1',
    deliveryManName: 'David Courier',
    status: 'SHIPPED',
    name: 'Alice Customer',
    address: '123 Market St',
    phone: '01700000000',
    totalPrice: 1200,
    paymentMethod: 'COD',
    paid: false,
    createdAt: '2026-12-06T12:00:00Z',
    items: [],
    statusHistories: [],
};

const renderOrderDetails = (orderId = 'order-1') => {
    const queryClient = new QueryClient({
        defaultOptions: {queries: {retry: false}},
    });
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const utils = render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter
                initialEntries={[`/orders/${orderId}`]}
                future={{v7_relativeSplatPath: true, v7_startTransition: true}}
            >
                <Routes>
                    <Route path="/orders/:id" element={<OrderDetails/>}/>
                    <Route path="/chats/:id" element={<div>Chat Route</div>}/>
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>
    );
    return {...utils, queryClient, invalidateSpy};
};

describe('OrderDetails Customer Support Outreach', () => {
    beforeEach(() => {
        mockGet.mockReset();
        mockPost.mockReset();
        mockPatch.mockReset();
        mockGet.mockResolvedValue({data: {data: sampleOrder}});
        mockPatch.mockResolvedValue({data: {data: sampleOrder}});
    });

    it('allows Admin to open an order-linked support chat via Contact Customer with { orderId, customerId }', async () => {
        mockStoreState.user = {
            id: 'admin-1',
            name: 'Support Admin',
            permissions: [PERMISSION.ADMIN_ACCESS],
        };
        mockPost.mockResolvedValue({
            data: {data: {id: 'sup-order-1', type: 'support'}},
        });

        renderOrderDetails();

        const contactBtn = await screen.findByRole('button', {name: /contact customer/i});
        expect(screen.queryByRole('button', {name: /message aspire care/i})).not.toBeInTheDocument();

        fireEvent.click(contactBtn);

        await waitFor(() => {
            expect(mockPost).toHaveBeenCalledWith('/chats/support', {
                orderId: 'order-1',
                customerId: 'cust-1',
            });
        });
        expect(await screen.findByText('Chat Route')).toBeInTheDocument();
    });

    it('keeps customer owner flow using Message Aspire Care without showing Contact Customer', async () => {
        mockStoreState.user = {
            id: 'cust-1',
            name: 'Alice Customer',
            permissions: [],
        };
        mockPost.mockResolvedValue({
            data: {data: {id: 'sup-cust-1', type: 'support'}},
        });

        renderOrderDetails();

        const supportBtn = await screen.findByRole('button', {name: /message aspire care/i});
        expect(screen.queryByRole('button', {name: /contact customer/i})).not.toBeInTheDocument();

        fireEvent.click(supportBtn);

        await waitFor(() => {
            expect(mockPost).toHaveBeenCalledWith('/chats/support', {orderId: 'order-1'});
        });
    });

    it('hides both Contact Customer and Message Aspire Care from delivery couriers', async () => {
        mockStoreState.user = {
            id: 'courier-1',
            name: 'David Courier',
            permissions: [PERMISSION.DELIVERY_MAN_ACCESS],
        };

        renderOrderDetails();

        await screen.findByRole('heading', {name: /order details/i});
        expect(screen.queryByRole('button', {name: /contact customer/i})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /message aspire care/i})).not.toBeInTheDocument();
    });

    it('invalidates queryKeys.chats.selected(chat.id) for support and delivery chats and guards concurrent opens', async () => {
        mockStoreState.user = {
            id: 'cust-1',
            name: 'Alice Customer',
            permissions: [],
        };

        let resolveSupport;
        let resolveDelivery;
        mockPost.mockImplementation((url) => {
            if (url === '/chats/support') {
                return new Promise((resolve) => {
                    resolveSupport = resolve;
                });
            }
            if (url === '/chats/delivery/order/order-1') {
                return new Promise((resolve) => {
                    resolveDelivery = resolve;
                });
            }
            return Promise.resolve({data: {data: {}}});
        });

        const queryClient = new QueryClient({
            defaultOptions: {queries: {retry: false}},
        });
        const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

        const wrapper = ({children}) => (
            <QueryClientProvider client={queryClient}>
                <MemoryRouter
                    initialEntries={['/orders/order-1']}
                    future={{v7_relativeSplatPath: true, v7_startTransition: true}}
                >
                    {children}
                </MemoryRouter>
            </QueryClientProvider>
        );

        const {result} = renderHook(() => useOrderDetails('order-1'), {wrapper});

        await waitFor(() => {
            expect(result.current.order?.id).toBe('order-1');
        });

        act(() => {
            result.current.handleContactSupport();
            result.current.handleContactSupport();
        });
        expect(mockPost).toHaveBeenCalledTimes(1);

        await act(async () => {
            resolveSupport({data: {data: {id: 'sup-order-99', type: 'support'}}});
        });

        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.chats.all});
        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.chats.selected('sup-order-99')});

        act(() => {
            result.current.handleOpenDeliveryChat();
            result.current.handleOpenDeliveryChat();
        });
        expect(mockPost).toHaveBeenCalledTimes(2);

        await act(async () => {
            resolveDelivery({data: {data: {id: 'del-order-99', type: 'delivery'}}});
        });

        expect(invalidateSpy).toHaveBeenCalledWith({queryKey: queryKeys.chats.selected('del-order-99')});
    });

    it('renders admin management actions by order status and executes status transitions', async () => {
        mockStoreState.user = {
            id: 'admin-1',
            name: 'Order Admin',
            permissions: [PERMISSION.ADMIN_ACCESS],
        };
        mockGet.mockResolvedValue({
            data: {
                data: {
                    ...sampleOrder,
                    status: 'Pending',
                    deliveryManId: null,
                    deliveryManName: null,
                },
            },
        });

        renderOrderDetails();

        const acceptBtn = await screen.findByRole('button', {name: /accept order/i});
        expect(screen.getByRole('button', {name: /reject order/i})).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /cancel order/i})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /dispatch & ship/i})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /mark refunded/i})).not.toBeInTheDocument();

        fireEvent.click(acceptBtn);

        await waitFor(() => {
            expect(mockPatch).toHaveBeenCalledWith('/orders/order-1/status', {
                status: 'Accepted',
                comment: undefined,
            });
        });

        fireEvent.click(screen.getByRole('button', {name: /reject order/i}));
        const dialogTitle = await screen.findByText(/reject this order\?/i);
        expect(dialogTitle).toBeInTheDocument();
        const confirmBtns = screen.getAllByRole('button', {name: /reject order/i});
        fireEvent.click(confirmBtns[confirmBtns.length - 1]);

        await waitFor(() => {
            expect(mockPatch).toHaveBeenCalledWith('/orders/order-1/status', {
                status: 'Rejected',
                comment: undefined,
            });
        });
    });

    it('shows Assign Courier without Mark Shipped until courier is assigned, then shows Mark Shipped', async () => {
        mockStoreState.user = {
            id: 'admin-1',
            name: 'Order Admin',
            permissions: [PERMISSION.ADMIN_ACCESS],
        };
        mockGet.mockResolvedValue({
            data: {
                data: {
                    ...sampleOrder,
                    status: 'Accepted',
                    paid: false,
                    deliveryManId: null,
                    deliveryManName: null,
                },
            },
        });

        const firstRender = renderOrderDetails();

        expect(await screen.findByRole('button', {name: /assign courier/i})).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /reject order/i})).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /mark shipped/i})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /dispatch & ship/i})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /cancel order/i})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /mark refunded/i})).not.toBeInTheDocument();
        firstRender.unmount();

        mockGet.mockResolvedValue({
            data: {
                data: {
                    ...sampleOrder,
                    status: 'Accepted',
                    paid: false,
                    deliveryManId: 'courier-1',
                    deliveryManName: 'David Courier',
                },
            },
        });
        const secondRender = renderOrderDetails('order-acc-assigned');
        expect(await screen.findByRole('button', {name: /mark shipped/i})).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /reassign courier/i})).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /^assign courier$/i})).not.toBeInTheDocument();
        secondRender.unmount();

        mockGet.mockResolvedValue({
            data: {
                data: {
                    ...sampleOrder,
                    status: 'Returned',
                    paid: false,
                },
            },
        });
        const thirdRender = renderOrderDetails('order-unpaid-ret');
        await screen.findByRole('heading', {name: /order details/i});
        expect(screen.queryByRole('button', {name: /mark refunded/i})).not.toBeInTheDocument();
        thirdRender.unmount();

        mockGet.mockResolvedValue({
            data: {
                data: {
                    ...sampleOrder,
                    status: 'Returned',
                    paid: true,
                },
            },
        });
        renderOrderDetails('order-paid-ret');
        expect(await screen.findByRole('button', {name: /mark refunded/i})).toBeInTheDocument();
    });

    it('hides admin management bar for terminal statuses and non-admin customers', async () => {
        mockStoreState.user = {
            id: 'admin-1',
            name: 'Order Admin',
            permissions: [PERMISSION.ADMIN_ACCESS],
        };
        mockGet.mockResolvedValue({
            data: {data: {...sampleOrder, status: 'Completed'}},
        });

        renderOrderDetails();

        await screen.findByRole('heading', {name: /order details/i});
        expect(screen.queryByText(/order management/i)).not.toBeInTheDocument();

        mockStoreState.user = {
            id: 'cust-1',
            name: 'Alice Customer',
            permissions: [],
        };
        mockGet.mockResolvedValue({
            data: {data: {...sampleOrder, status: 'Pending'}},
        });

        renderOrderDetails();
        await waitFor(() => {
            expect(screen.queryByRole('button', {name: /accept order/i})).not.toBeInTheDocument();
        });
    });
});
