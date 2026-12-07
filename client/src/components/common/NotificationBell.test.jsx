import {describe, it, expect, vi, beforeEach} from 'vitest';
import {render, screen, waitFor, fireEvent, act} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import NotificationBell from './NotificationBell';
import {Notification} from './Notification';
import {registerNotificationListeners} from '@/services/realtime/notificationSocket';
import {NOTIFICATION_EVENT} from '@/services/realtime/socketEvents';
import {useNotificationStore} from '@/store/useNotificationStore';

const {mockGet, mockPatch, mockToastify} = vi.hoisted(() => ({
    mockGet: vi.fn(),
    mockPatch: vi.fn(),
    mockToastify: vi.fn(),
}));

vi.mock('@/services/http/Axios', () => ({
    AuthenticatedAxios: {
        get: mockGet,
        patch: mockPatch,
    },
}));

vi.mock('@/services/http/Axios.js', () => ({
    AuthenticatedAxios: {
        get: mockGet,
        patch: mockPatch,
    },
}));

vi.mock('@/common/toastify.js', () => ({
    toastify: mockToastify,
}));

const renderBell = () => {
    const queryClient = new QueryClient({
        defaultOptions: {queries: {retry: false}},
    });
    const utils = render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter
                initialEntries={['/']}
                future={{v7_relativeSplatPath: true, v7_startTransition: true}}
            >
                <Routes>
                    <Route path="/" element={<NotificationBell/>}/>
                    <Route path="/orders/:id" element={<div>Order Target Page</div>}/>
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>
    );
    return {...utils, queryClient};
};

describe('NotificationBell', () => {
    beforeEach(() => {
        mockGet.mockReset();
        mockPatch.mockReset();
        mockToastify.mockReset();
        useNotificationStore.setState({alerts: []});
    });

    it('renders unread count badge and caps badge at 99+ when unread > 99', async () => {
        mockGet.mockImplementation((url) => {
            if (url === '/notifications/unread-count') {
                return Promise.resolve({data: {data: {unreadCount: 125}}});
            }
            return Promise.resolve({data: {data: {content: []}}});
        });

        renderBell();

        expect(await screen.findByText('99+')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Notifications'})).toBeInTheDocument();
    });

    it('fetches notifications on dropdown open, marks single unread read and navigates on safe internal link', async () => {
        const user = userEvent.setup();
        mockGet.mockImplementation((url) => {
            if (url === '/notifications/unread-count') {
                return Promise.resolve({data: {data: {unreadCount: 2}}});
            }
            if (url === '/notifications') {
                return Promise.resolve({
                    data: {
                        data: {
                            notifications: [
                                {
                                    id: 'notif-1',
                                    type: 'Success',
                                    message: 'Your order has shipped',
                                    link: '/orders/order-42',
                                    read: false,
                                    createdAt: new Date().toISOString(),
                                },
                                {
                                    id: 'notif-2',
                                    type: 'Info',
                                    message: 'Welcome back',
                                    link: null,
                                    read: true,
                                    createdAt: new Date().toISOString(),
                                },
                            ],
                        },
                    },
                });
            }
            return Promise.resolve({data: {data: {}}});
        });
        mockPatch.mockResolvedValue({data: {data: {}}});

        renderBell();

        expect(await screen.findByText('2')).toBeInTheDocument();
        await user.click(screen.getByRole('button', {name: 'Notifications'}));

        await waitFor(() => {
            expect(mockGet).toHaveBeenCalledWith('/notifications', {params: {page: 0, size: 15}});
        });
        expect(await screen.findByText('Your order has shipped')).toBeInTheDocument();
        expect(screen.getByText('Welcome back')).toBeInTheDocument();
        expect(screen.getByText('View →')).toBeInTheDocument();

        await user.click(screen.getByText('Your order has shipped'));

        await waitFor(() => {
            expect(mockPatch).toHaveBeenCalledWith('/notifications/notif-1/read');
        });
        expect(await screen.findByText('Order Target Page')).toBeInTheDocument();
    });

    it('marks all notifications read when clicking Mark all read and displays empty state when list is empty', async () => {
        const user = userEvent.setup();
        let unreadCount = 3;
        mockGet.mockImplementation((url) => {
            if (url === '/notifications/unread-count') {
                return Promise.resolve({data: {data: {unreadCount}}});
            }
            if (url === '/notifications') {
                return Promise.resolve({data: {data: {notifications: []}}});
            }
            return Promise.resolve({data: {data: {}}});
        });
        mockPatch.mockImplementation((url) => {
            if (url === '/notifications/read-all') {
                unreadCount = 0;
            }
            return Promise.resolve({data: {data: {}}});
        });

        renderBell();

        await user.click(screen.getByRole('button', {name: 'Notifications'}));

        expect(await screen.findByText('No notifications yet')).toBeInTheDocument();
        const markAllBtn = screen.getByRole('button', {name: /mark all read/i});
        await user.click(markAllBtn);

        await waitFor(() => {
            expect(mockPatch).toHaveBeenCalledWith('/notifications/read-all');
        });
        await waitFor(() => {
            expect(screen.queryByRole('button', {name: /mark all read/i})).not.toBeInTheDocument();
        });
    });

    it('rejects unsafe external links such as https://evil.com and //evil.com', async () => {
        const user = userEvent.setup();
        mockGet.mockImplementation((url) => {
            if (url === '/notifications/unread-count') {
                return Promise.resolve({data: {data: {unreadCount: 2}}});
            }
            if (url === '/notifications') {
                return Promise.resolve({
                    data: {
                        data: {
                            notifications: [
                                {
                                    id: 'notif-evil-https',
                                    type: 'Warning',
                                    message: 'Suspicious external link',
                                    link: 'https://evil.com/steal',
                                    read: false,
                                    createdAt: new Date().toISOString(),
                                },
                                {
                                    id: 'notif-evil-proto',
                                    type: 'Error',
                                    message: 'Protocol relative link',
                                    link: '//evil.com/steal',
                                    read: false,
                                    createdAt: new Date().toISOString(),
                                },
                                {
                                    id: 'notif-evil-ctrl',
                                    type: 'Error',
                                    message: 'Control char backslash link',
                                    link: '/\t//evil.com/steal',
                                    read: false,
                                    createdAt: new Date().toISOString(),
                                },
                            ],
                        },
                    },
                });
            }
            return Promise.resolve({data: {data: {}}});
        });
        mockPatch.mockResolvedValue({data: {data: {}}});

        renderBell();

        await user.click(screen.getByRole('button', {name: 'Notifications'}));

        expect(await screen.findByText('Suspicious external link')).toBeInTheDocument();
        expect(screen.getByText('Protocol relative link')).toBeInTheDocument();
        expect(screen.queryByText('View →')).not.toBeInTheDocument();

        await user.click(screen.getByText('Suspicious external link'));
        await waitFor(() => {
            expect(mockPatch).toHaveBeenCalledWith('/notifications/notif-evil-https/read');
        });
        expect(screen.queryByText('Order Target Page')).not.toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Notifications'})).toBeInTheDocument();
    });
});

describe('Notification toast & socket listener', () => {
    beforeEach(() => {
        useNotificationStore.setState({alerts: []});
    });

    it('renders safe internal link on Notification toast and ignores unsafe external links', () => {
        const onClose = vi.fn();
        const {unmount} = render(
            <MemoryRouter future={{v7_relativeSplatPath: true, v7_startTransition: true}}>
                <Notification
                    notification={{id: '1', type: 'Info', message: 'Order updated', link: '/orders/order-99'}}
                    onClose={onClose}
                />
            </MemoryRouter>
        );

        const viewLink = screen.getByRole('link', {name: 'View →'});
        expect(viewLink).toHaveAttribute('href', '/orders/order-99');
        fireEvent.click(viewLink);
        expect(onClose).toHaveBeenCalledTimes(1);
        unmount();

        render(
            <MemoryRouter future={{v7_relativeSplatPath: true, v7_startTransition: true}}>
                <Notification
                    notification={{id: '2', type: 'Warning', message: 'Unsafe alert', link: '//evil.com'}}
                    onClose={vi.fn()}
                />
            </MemoryRouter>
        );
        expect(screen.getByText('Unsafe alert')).toBeInTheDocument();
        expect(screen.queryByRole('link', {name: 'View →'})).not.toBeInTheDocument();
    });

    it('forwards id and link into notification store and invokes onNotification callback on socket event', () => {
        const listeners = {};
        const mockSocket = {
            on: vi.fn((event, cb) => {
                listeners[event] = cb;
            }),
            off: vi.fn(),
        };
        const onNotification = vi.fn();

        const cleanup = registerNotificationListeners(mockSocket, onNotification);

        act(() => {
            listeners[NOTIFICATION_EVENT]?.({
                id: 'notif-socket-1',
                type: 'Success',
                message: 'Shipped!',
                link: '/orders/order-123',
            });
        });

        const alerts = useNotificationStore.getState().alerts;
        expect(alerts).toHaveLength(1);
        expect(alerts[0]).toMatchObject({
            id: 'notif-socket-1',
            type: 'Success',
            message: 'Shipped!',
            link: '/orders/order-123',
        });
        expect(onNotification).toHaveBeenCalledTimes(1);

        cleanup();
        expect(mockSocket.off).toHaveBeenCalledWith(NOTIFICATION_EVENT, expect.any(Function));
    });
});
