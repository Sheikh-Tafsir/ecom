import {describe, it, expect, vi, beforeEach} from 'vitest';
import {render, screen, waitFor, fireEvent, act, within} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import Chats from './Chats';
import {PERMISSION} from '@/constants/auth.constants';
import {TOAST_TYPE} from '@/constants/app.constants';
import {CHAT_ACCESS_REVOKED_EVENT} from '@/services/realtime/socketEvents';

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

const {mockGet, mockPost, mockToastify, mockStoreState} = vi.hoisted(() => ({
    mockGet: vi.fn(),
    mockPost: vi.fn(),
    mockToastify: vi.fn(),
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
    toastify: mockToastify,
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
        mockToastify.mockReset();
        mockStoreState.socket = null;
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
        expect(screen.queryByPlaceholderText('Search store team...')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('Start new staff group')).not.toBeInTheDocument();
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
                            otherUserId: 'cust-1',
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
        expect(screen.getByText('Unassigned · Support Queue')).toBeInTheDocument();
        expect(screen.getByText(/assigned agent:/i)).toBeInTheDocument();
        expect(screen.getByText(/participants \(1\)/i)).toBeInTheDocument();
        expect(screen.queryByPlaceholderText('Type your message...')).not.toBeInTheDocument();
        expect(mockPost).not.toHaveBeenCalledWith('/chats/ticket-1/view', expect.anything());

        fireEvent.click(screen.getByRole('button', {name: /claim now/i}));
        await waitFor(() => {
            expect(mockPost).toHaveBeenCalledWith('/chats/support/ticket-1/claim');
        });
    });

    it('shows Assigned to subtitle and marks seen when admin views their claimed support ticket even with otherUserId', async () => {
        mockStoreState.user = {
            id: 'admin-1',
            name: 'Support Admin',
            permissions: [PERMISSION.ADMIN_ACCESS],
        };

        mockGet.mockImplementation((url) => {
            if (url === '/chats') {
                return Promise.resolve({data: {data: {chats: []}}});
            }
            if (url === '/chats/ticket-2') {
                return Promise.resolve({
                    data: {
                        data: {
                            id: 'ticket-2',
                            type: 'support',
                            status: 'open',
                            assignedTo: 'admin-1',
                            assignedToUser: {id: 'admin-1', name: 'Support Admin'},
                            otherUserId: 'cust-1',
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
            if (url === '/chats/support/inbox') {
                return Promise.resolve({data: {data: {chats: [], counts: {}, pagination: {}}}});
            }
            if (url === '/users/staff/admins') {
                return Promise.resolve({data: {data: [{id: 'admin-1', name: 'Support Admin'}]}});
            }
            return Promise.resolve({data: {data: []}});
        });
        mockPost.mockResolvedValue({data: {message: 'Messages marked as seen'}});

        renderChats('/chats/ticket-2');

        expect(await screen.findByText('Assigned to Support Admin')).toBeInTheDocument();
        await waitFor(() => {
            expect(mockPost).toHaveBeenCalledWith(
                '/chats/ticket-2/view',
                expect.objectContaining({lastSeen: expect.any(String)})
            );
        });
    });

    it("does not call /view and shows assigned agent subtitle when admin inspects another agent's ticket", async () => {
        mockStoreState.user = {
            id: 'admin-1',
            name: 'Support Admin',
            permissions: [PERMISSION.ADMIN_ACCESS],
        };

        mockGet.mockImplementation((url) => {
            if (url === '/chats') {
                return Promise.resolve({data: {data: {chats: []}}});
            }
            if (url === '/chats/ticket-3') {
                return Promise.resolve({
                    data: {
                        data: {
                            id: 'ticket-3',
                            type: 'support',
                            status: 'open',
                            assignedTo: 'admin-2',
                            assignedToUser: {id: 'admin-2', name: 'Bob Support'},
                            otherUserId: 'cust-1',
                            name: 'Alice Customer',
                            participants: [
                                {id: 'cust-1', userId: 'cust-1', name: 'Alice Customer', role: 'member'},
                                {id: 'admin-2', userId: 'admin-2', name: 'Bob Support', role: 'admin'},
                            ],
                            messages: [],
                            pagination: {hasMore: false},
                        },
                    },
                });
            }
            if (url === '/chats/support/inbox') {
                return Promise.resolve({data: {data: {chats: [], counts: {}, pagination: {}}}});
            }
            if (url === '/users/staff/admins') {
                return Promise.resolve({
                    data: {
                        data: [
                            {id: 'admin-1', name: 'Support Admin'},
                            {id: 'admin-2', name: 'Bob Support'},
                        ],
                    },
                });
            }
            return Promise.resolve({data: {data: []}});
        });

        renderChats('/chats/ticket-3');

        expect(await screen.findByText('Assigned to Bob Support')).toBeInTheDocument();
        expect(screen.getByText(/assigned to bob support — reassign to yourself to reply/i)).toBeInTheDocument();
        expect(mockPost).not.toHaveBeenCalledWith('/chats/ticket-3/view', expect.anything());
    });

    it('clears direct_draft when clicking the active chat link in ChatList and shows info toast on support_reassigned', async () => {
        const listeners = {};
        const mockSocket = {
            on: vi.fn((event, cb) => {
                listeners[event] = cb;
            }),
            off: vi.fn((event) => {
                delete listeners[event];
            }),
            emit: vi.fn(),
        };
        mockStoreState.socket = mockSocket;
        mockStoreState.user = {
            id: 'admin-1',
            name: 'Support Admin',
            permissions: [PERMISSION.ADMIN_ACCESS],
        };

        mockGet.mockImplementation((url) => {
            if (url === '/chats') {
                return Promise.resolve({
                    data: {
                        data: {
                            chats: [
                                {
                                    id: 'chat-1',
                                    type: 'direct',
                                    name: 'Existing Colleague',
                                    lastMessage: 'Hello there',
                                    lastSent: '2026-12-06T12:00:00Z',
                                    otherUserId: 'staff-1',
                                    participants: [
                                        {id: 'admin-1', userId: 'admin-1', name: 'Support Admin'},
                                        {id: 'staff-1', userId: 'staff-1', name: 'Existing Colleague'},
                                    ],
                                },
                            ],
                        },
                    },
                });
            }
            if (url === '/chats/chat-1') {
                return Promise.resolve({
                    data: {
                        data: {
                            id: 'chat-1',
                            type: 'direct',
                            name: 'Existing Colleague',
                            otherUserId: 'staff-1',
                            participants: [
                                {id: 'admin-1', userId: 'admin-1', name: 'Support Admin'},
                                {id: 'staff-1', userId: 'staff-1', name: 'Existing Colleague'},
                            ],
                            messages: [
                                {
                                    id: 'm-1',
                                    chatId: 'chat-1',
                                    senderId: 'staff-1',
                                    content: 'Original thread message',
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
            if (url === '/users/staff/delivery-men') {
                return Promise.resolve({
                    data: {data: [{id: 'staff-2', name: 'New Draft Target', image: null}]},
                });
            }
            return Promise.resolve({data: {data: []}});
        });
        mockPost.mockImplementation((url) => {
            if (url === '/chats/conversations/open') {
                return Promise.resolve({
                    data: {
                        data: {
                            mode: 'direct_draft',
                            chatId: null,
                            receiver: {id: 'staff-2', name: 'New Draft Target', image: null},
                        },
                    },
                });
            }
            return Promise.resolve({data: {message: 'ok'}});
        });

        renderChats('/chats/chat-1');

        expect(await screen.findByText('Original thread message')).toBeInTheDocument();

        const searchInput = screen.getByPlaceholderText('Search store team...');
        fireEvent.focus(searchInput);
        fireEvent.change(searchInput, {target: {value: 'New'}});
        const draftOption = await screen.findByText('New Draft Target');
        fireEvent.click(draftOption);

        expect(await screen.findByRole('heading', {level: 2, name: 'New Draft Target'})).toBeInTheDocument();
        expect(screen.queryByText('Original thread message')).not.toBeInTheDocument();

        const chatListLink = screen.getByText('Existing Colleague').closest('a');
        fireEvent.click(chatListLink);

        expect(await screen.findByText('Original thread message')).toBeInTheDocument();
        expect(screen.queryByRole('heading', {level: 2, name: 'New Draft Target'})).not.toBeInTheDocument();

        act(() => {
            listeners[CHAT_ACCESS_REVOKED_EVENT]?.({
                data: {chatId: 'chat-1', reason: 'support_reassigned'},
            });
        });

        expect(mockToastify).toHaveBeenCalledWith(
            TOAST_TYPE.INFO,
            'This support ticket was reassigned to another agent'
        );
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
        expect(screen.queryByPlaceholderText('Search store team...')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('Start new staff group')).not.toBeInTheDocument();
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

    it('limits Admin My Chats sidebar search strictly to Store Team without exposing customers via /users/search', async () => {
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
            if (url === '/users/staff/admins') {
                return Promise.resolve({
                    data: {
                        data: [
                            {id: 'admin-1', name: 'Support Admin', image: null},
                            {id: 'admin-2', name: 'Second Agent', image: null},
                        ],
                    },
                });
            }
            if (url === '/users/staff/delivery-men') {
                return Promise.resolve({
                    data: {data: [{id: 'courier-1', name: 'David Courier', image: null}]},
                });
            }
            return Promise.resolve({data: {data: []}});
        });
        mockPost.mockResolvedValue({
            data: {
                data: {
                    mode: 'direct_draft',
                    chatId: null,
                    receiver: {id: 'courier-1', name: 'David Courier', image: null},
                },
            },
        });

        renderChats();

        const searchInput = await screen.findByPlaceholderText('Search store team...');
        fireEvent.focus(searchInput);

        expect(await screen.findByText('Second Agent')).toBeInTheDocument();
        expect(screen.getByText('David Courier')).toBeInTheDocument();
        expect(mockGet).not.toHaveBeenCalledWith('/users/search', expect.anything());

        fireEvent.change(searchInput, {target: {value: 'David'}});
        fireEvent.click(await screen.findByText('David Courier'));

        await waitFor(() => {
            expect(mockPost).toHaveBeenCalledWith('/chats/conversations/open', {targetUserId: 'courier-1'});
        });
    });

    it('resets avoidUserIds and preSelectedUserIds when opening New staff group after Add Participants on an existing group', async () => {
        mockStoreState.user = {
            id: 'admin-1',
            name: 'Support Admin',
            permissions: [PERMISSION.ADMIN_ACCESS],
        };

        mockGet.mockImplementation((url) => {
            if (url === '/chats') {
                return Promise.resolve({
                    data: {
                        data: {
                            chats: [
                                {
                                    id: 'grp-1',
                                    type: 'group',
                                    name: 'Ops Team',
                                    lastMessage: 'Hello',
                                    lastSent: '2026-12-06T12:00:00Z',
                                    participants: [
                                        {id: 'admin-1', userId: 'admin-1', name: 'Support Admin', role: 'admin'},
                                        {id: 'staff-1', userId: 'staff-1', name: 'Second Agent', role: 'member'},
                                    ],
                                },
                            ],
                        },
                    },
                });
            }
            if (url === '/chats/grp-1') {
                return Promise.resolve({
                    data: {
                        data: {
                            id: 'grp-1',
                            type: 'group',
                            name: 'Ops Team',
                            participants: [
                                {id: 'admin-1', userId: 'admin-1', name: 'Support Admin', role: 'admin'},
                                {id: 'staff-1', userId: 'staff-1', name: 'Second Agent', role: 'member'},
                            ],
                            messages: [],
                            pagination: {hasMore: false},
                        },
                    },
                });
            }
            if (url === '/chats/support/inbox') {
                return Promise.resolve({data: {data: {chats: [], counts: {}, pagination: {}}}});
            }
            if (url === '/users/staff/admins') {
                return Promise.resolve({
                    data: {
                        data: [
                            {id: 'admin-1', name: 'Support Admin'},
                            {id: 'staff-1', name: 'Second Agent'},
                        ],
                    },
                });
            }
            if (url === '/users/staff/delivery-men') {
                return Promise.resolve({
                    data: {data: [{id: 'courier-1', name: 'David Courier'}]},
                });
            }
            return Promise.resolve({data: {data: []}});
        });
        mockPost.mockResolvedValue({data: {message: 'Group created', data: 'grp-2'}});

        renderChats('/chats/grp-1');

        const addParticipantsBtn = await screen.findByRole('button', {name: /^add$/i});
        fireEvent.click(addParticipantsBtn);

        let dialog = await screen.findByRole('dialog');
        expect(await within(dialog).findByText('David Courier')).toBeInTheDocument();
        expect(within(dialog).queryByText('Second Agent')).not.toBeInTheDocument();

        fireEvent.click(within(dialog).getByRole('button', {name: /cancel/i}));
        await waitFor(() => {
            expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        });

        fireEvent.click(screen.getByLabelText('Start new staff group'));
        dialog = await screen.findByRole('dialog');

        expect(await within(dialog).findByText('Second Agent')).toBeInTheDocument();
        expect(within(dialog).getByText('David Courier')).toBeInTheDocument();

        fireEvent.click(within(dialog).getByText('Second Agent'));
        fireEvent.click(within(dialog).getByText('David Courier'));
        fireEvent.click(within(dialog).getByRole('button', {name: /confirm \(2\)/i}));

        await waitFor(() => {
            expect(mockPost).toHaveBeenCalledWith('/chats/groups', {
                users: [
                    {id: 'staff-1', name: 'Second Agent'},
                    {id: 'courier-1', name: 'David Courier'},
                ],
            });
        });
        expect(mockPost).not.toHaveBeenCalledWith('/chats/groups/grp-1/participants', expect.anything());
    });

    it('renders Loading store team... in ChatSearch while team directory is loading', async () => {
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
            if (url === '/users/staff/admins' || url === '/users/staff/delivery-men') {
                return new Promise(() => {});
            }
            return Promise.resolve({data: {data: []}});
        });

        renderChats();

        const searchInput = await screen.findByPlaceholderText('Search store team...');
        fireEvent.focus(searchInput);

        expect(await screen.findByText('Loading store team...')).toBeInTheDocument();
        expect(screen.queryByText('No team member found')).not.toBeInTheDocument();
    });

    it('fires /chats/conversations/open only once on mousedown + click and resets UserSelectorDialog loading on group failure', async () => {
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
            if (url === '/users/staff/admins') {
                return Promise.resolve({
                    data: {data: [{id: 'staff-1', name: 'Second Agent'}]},
                });
            }
            if (url === '/users/staff/delivery-men') {
                return Promise.resolve({
                    data: {data: [{id: 'courier-1', name: 'David Courier'}]},
                });
            }
            return Promise.resolve({data: {data: []}});
        });

        let openCalls = 0;
        mockPost.mockImplementation((url) => {
            if (url === '/chats/conversations/open') {
                openCalls += 1;
                return Promise.resolve({
                    data: {data: {mode: 'direct_draft', chatId: null, receiver: {id: 'courier-1', name: 'David Courier'}}},
                });
            }
            if (url === '/chats/groups') {
                return Promise.reject(new Error('Group creation failed'));
            }
            return Promise.resolve({data: {data: {}}});
        });

        renderChats();

        const searchInput = await screen.findByPlaceholderText('Search store team...');
        fireEvent.focus(searchInput);

        const courierOption = await screen.findByText('David Courier');
        fireEvent.mouseDown(courierOption);
        fireEvent.click(courierOption);

        await waitFor(() => {
            expect(openCalls).toBe(1);
        });

        fireEvent.click(screen.getByLabelText('Start new staff group'));
        const dialog = await screen.findByRole('dialog');
        fireEvent.click(await within(dialog).findByText('Second Agent'));
        fireEvent.click(within(dialog).getByText('David Courier'));
        fireEvent.click(within(dialog).getByRole('button', {name: /confirm \(2\)/i}));

        await waitFor(() => {
            expect(mockPost).toHaveBeenCalledWith('/chats/groups', expect.any(Object));
        });
        expect(await within(dialog).findByRole('button', {name: /confirm \(2\)/i})).not.toBeDisabled();
    });
});
