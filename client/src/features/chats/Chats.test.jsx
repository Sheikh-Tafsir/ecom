import {describe, it, expect, vi, beforeEach} from 'vitest';
import {render, screen, waitFor, fireEvent} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import Chats from './Chats';
import {PERMISSION} from '@/constants/auth.constants';

if (!globalThis.ResizeObserver) {
    globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
    };
}
if (!globalThis.IntersectionObserver) {
    globalThis.IntersectionObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
    };
}
if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = vi.fn();
}

const {mockGet, mockPost, mockStoreState} = vi.hoisted(() => ({
    mockGet: vi.fn(),
    mockPost: vi.fn(),
    mockStoreState: {
        user: null,
        socket: null,
    },
}));

vi.mock('@/services/http/Axios.js', () => ({
    AuthenticatedAxios: {
        get: mockGet,
        post: mockPost,
    },
}));

vi.mock('@/services/http/Axios', () => ({
    AuthenticatedAxios: {
        get: mockGet,
        post: mockPost,
    },
}));

vi.mock('@/store/useUserStore.js', () => ({
    useUserStore: (selector) => (selector ? selector(mockStoreState) : mockStoreState),
}));

vi.mock('@/store/useUserStore', () => ({
    useUserStore: (selector) => (selector ? selector(mockStoreState) : mockStoreState),
}));

vi.mock('@/common/toastify.js', () => ({
    toastify: vi.fn(),
}));

const renderChats = (initialEntry = '/chats') => {
    const queryClient = new QueryClient({
        defaultOptions: {queries: {retry: false}},
    });
    return render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter
                initialEntries={[initialEntry]}
                future={{v7_relativeSplatPath: true, v7_startTransition: true}}
            >
                <Routes>
                    <Route path="/chats" element={<Chats/>}/>
                    <Route path="/chats/:id" element={<Chats/>}/>
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>
    );
};

describe('Role-Scoped Chats Page', () => {
    beforeEach(() => {
        mockGet.mockReset();
        mockPost.mockReset();
    });

    it('hides free user search / group dialog for customers and opens support ticket via POST /chats/support', async () => {
        mockStoreState.user = {
            id: 'cust-1',
            name: 'Alice Customer',
            permissions: [],
        };

        mockGet.mockResolvedValue({
            data: {
                data: {
                    chats: [],
                },
            },
        });
        mockPost.mockResolvedValue({
            data: {
                data: {
                    id: 'sup-1',
                    type: 'support',
                    status: 'open',
                    name: 'Aspire Care',
                    participants: [{id: 'cust-1', userId: 'cust-1', name: 'Alice Customer', role: 'member'}],
                    messages: [],
                },
            },
        });

        renderChats();

        expect(await screen.findByText('Aspire Care & Order Messaging')).toBeInTheDocument();
        expect(screen.queryByPlaceholderText('Search for people...')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('Start new conversation')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /contact support/i})).not.toBeInTheDocument();

        const supportButtons = screen.getAllByRole('button', {name: /message aspire care/i});
        expect(supportButtons).toHaveLength(1);
        fireEvent.click(supportButtons[0]);

        await waitFor(() => {
            expect(mockPost).toHaveBeenCalledWith('/chats/support', {});
        });
    });

    it('hides internal queue and agent labels when customer views an Aspire Care conversation', async () => {
        mockStoreState.user = {
            id: 'cust-1',
            name: 'Alice Customer',
            permissions: [],
        };

        mockGet.mockImplementation((url) => {
            if (url === '/chats') {
                return Promise.resolve({data: {data: {chats: []}}});
            }
            if (url === '/chats/sup-1') {
                return Promise.resolve({
                    data: {
                        data: {
                            id: 'sup-1',
                            type: 'support',
                            status: 'open',
                            assignedTo: null,
                            name: 'Aspire Care',
                            participants: [{id: 'cust-1', userId: 'cust-1', name: 'Alice Customer', role: 'member'}],
                            messages: [],
                            pagination: {hasMore: false},
                        },
                    },
                });
            }
            return Promise.resolve({data: {data: []}});
        });

        renderChats('/chats/sup-1');

        expect(await screen.findByText('Care Status')).toBeInTheDocument();
        expect(screen.getByText(/help & support/i)).toBeInTheDocument();
        expect(screen.queryByText(/support queue/i)).not.toBeInTheDocument();
        expect(screen.queryByText(/assigned agent/i)).not.toBeInTheDocument();
        expect(screen.queryByText(/participants \(/i)).not.toBeInTheDocument();
    });

    it('shows Admin Support Inbox tab with unassigned ticket count and allows claiming', async () => {
        mockStoreState.user = {
            id: 'admin-1',
            name: 'Support Admin',
            permissions: [PERMISSION.ADMIN_ACCESS],
        };

        mockGet.mockImplementation((url) => {
            if (url === '/chats') {
                return Promise.resolve({data: {data: {chats: []}}});
            }
            if (url === '/chats/support/inbox') {
                return Promise.resolve({
                    data: {
                        data: {
                            chats: [
                                {
                                    id: 'ticket-1',
                                    type: 'support',
                                    status: 'open',
                                    name: 'Alice Customer',
                                    lastMessage: 'Order issue',
                                    lastSent: '2026-12-06T12:00:00Z',
                                    assignedTo: null,
                                },
                            ],
                            counts: {unassigned: 1, mine: 0, open: 1, closed: 0},
                            pagination: {},
                        },
                    },
                });
            }
            if (url === '/users/staff/admins') {
                return Promise.resolve({data: {data: [{id: 'admin-1', name: 'Support Admin'}]}});
            }
            return Promise.resolve({data: {data: []}});
        });
        mockPost.mockResolvedValue({data: {data: {id: 'ticket-1', status: 'open', assignedTo: 'admin-1'}}});

        renderChats();

        const inboxTab = await screen.findByRole('button', {name: /^support inbox/i});
        expect(inboxTab).toBeInTheDocument();
        expect(await screen.findByText('1')).toBeInTheDocument();

        fireEvent.click(inboxTab);

        expect(await screen.findByText('Alice Customer')).toBeInTheDocument();
        const claimBtn = screen.getByRole('button', {name: /^claim$/i});
        fireEvent.click(claimBtn);

        await waitFor(() => {
            expect(mockPost).toHaveBeenCalledWith('/chats/support/ticket-1/claim');
        });
    });

    it('locks composer for admins inspecting an unclaimed support ticket until claimed', async () => {
        mockStoreState.user = {
            id: 'admin-1',
            name: 'Support Admin',
            permissions: [PERMISSION.ADMIN_ACCESS],
        };

        mockGet.mockImplementation((url) => {
            if (url === '/chats') {
                return Promise.resolve({data: {data: {chats: []}}});
            }
            if (url === '/chats/ticket-1') {
                return Promise.resolve({
                    data: {
                        data: {
                            id: 'ticket-1',
                            type: 'support',
                            status: 'open',
                            assignedTo: null,
                            name: 'Alice Customer',
                            participants: [{id: 'cust-1', userId: 'cust-1', name: 'Alice Customer', role: 'member'}],
                            messages: [
                                {
                                    id: 'msg-1',
                                    chatId: 'ticket-1',
                                    senderId: 'cust-1',
                                    content: 'Need help',
                                    contentType: 'text',
                                    createdAt: '2026-12-06T12:00:00Z',
                                },
                            ],
                            pagination: {hasMore: false},
                        },
                    },
                });
            }
            if (url === '/chats/support/inbox') {
                return Promise.resolve({data: {data: {chats: [], counts: {}, pagination: {}}}});
            }
            if (url === '/users/staff/admins') {
                return Promise.resolve({data: {data: [{id: 'admin-1', name: 'Support Admin'}]}});
            }
            return Promise.resolve({data: {data: []}});
        });
        mockPost.mockResolvedValue({data: {data: {id: 'ticket-1', status: 'open', assignedTo: 'admin-1'}}});

        renderChats('/chats/ticket-1');

        expect(await screen.findByText(/claim this support ticket to reply to the customer/i)).toBeInTheDocument();
        expect(screen.getByText(/assigned agent:/i)).toBeInTheDocument();
        expect(screen.getByText(/participants \(1\)/i)).toBeInTheDocument();
        expect(screen.queryByPlaceholderText('Type your message...')).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: /claim now/i}));
        await waitFor(() => {
            expect(mockPost).toHaveBeenCalledWith('/chats/support/ticket-1/claim');
        });
    });

    it('provides delivery partners with Store Team staff messaging while blocking customer search, groups, and inbox', async () => {
        mockStoreState.user = {
            id: 'courier-1',
            name: 'Courier One',
            permissions: [PERMISSION.DELIVERY_MAN_ACCESS],
        };

        mockGet.mockImplementation((url) => {
            if (url === '/chats') {
                return Promise.resolve({data: {data: {chats: []}}});
            }
            if (url === '/users/staff/admins') {
                return Promise.resolve({data: {data: [{id: 'admin-1', name: 'Support Admin'}]}});
            }
            if (url === '/users/staff/delivery-men') {
                return Promise.resolve({data: {data: [{id: 'courier-1', name: 'Courier One'}, {id: 'courier-2', name: 'Courier Two'}]}});
            }
            return Promise.resolve({data: {data: []}});
        });
        mockPost.mockResolvedValue({
            data: {
                data: {
                    mode: 'direct_draft',
                    chatId: null,
                    receiver: {id: 'admin-1', name: 'Support Admin', image: null},
                },
            },
        });

        renderChats();

        expect(await screen.findByText('Delivery Messaging')).toBeInTheDocument();
        expect(screen.queryByPlaceholderText('Search for people...')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('Start new conversation')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /message aspire care/i})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /^support inbox/i})).not.toBeInTheDocument();

        const teamInput = screen.getByPlaceholderText('Message admin or courier...');
        fireEvent.focus(teamInput);
        const adminOption = await screen.findByText('Support Admin');
        fireEvent.click(adminOption);

        await waitFor(() => {
            expect(mockPost).toHaveBeenCalledWith('/chats/conversations/open', {targetUserId: 'admin-1'});
        });
        expect(mockGet).not.toHaveBeenCalledWith('/users/search', expect.anything());
    });

    it('routes Admin searching a customer directly to their canonical Support ticket without creating a second direct chat', async () => {
        mockStoreState.user = {
            id: 'admin-1',
            name: 'Support Admin',
            permissions: [PERMISSION.ADMIN_ACCESS],
        };

        mockGet.mockImplementation((url) => {
            if (url === '/chats') {
                return Promise.resolve({data: {data: {chats: []}}});
            }
            if (url === '/chats/support/inbox') {
                return Promise.resolve({data: {data: {chats: [], counts: {}, pagination: {}}}});
            }
            if (url === '/users/search') {
                return Promise.resolve({data: {data: [{id: 'cust-1', name: 'Alice Customer', image: null}]}});
            }
            if (url === '/chats/sup-canonical') {
                return Promise.resolve({
                    data: {
                        data: {
                            id: 'sup-canonical',
                            type: 'support',
                            status: 'open',
                            assignedTo: 'admin-1',
                            name: 'Alice Customer',
                            participants: [
                                {id: 'cust-1', userId: 'cust-1', name: 'Alice Customer', role: 'member'},
                                {id: 'admin-1', userId: 'admin-1', name: 'Support Admin', role: 'admin'},
                            ],
                            messages: [],
                            pagination: {hasMore: false},
                        },
                    },
                });
            }
            return Promise.resolve({data: {data: []}});
        });
        mockPost.mockResolvedValue({
            data: {
                data: {
                    mode: 'support',
                    chatId: 'sup-canonical',
                },
            },
        });

        renderChats();

        const searchInput = await screen.findByPlaceholderText('Search for people...');
        fireEvent.change(searchInput, {target: {value: 'Alice'}});
        const customerOption = await screen.findByText('Alice Customer');
        fireEvent.click(customerOption);

        await waitFor(() => {
            expect(mockPost).toHaveBeenCalledWith('/chats/conversations/open', {targetUserId: 'cust-1'});
        });
    });
});
