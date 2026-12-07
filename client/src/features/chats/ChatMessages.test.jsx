import {describe, it, expect, vi, beforeEach} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import ChatMessages from './ChatMessages';
import {CONTENT_TYPE, CHAT_TYPE, CHAT_STATUS} from '@/constants/chat.constants';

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

const {mockStoreState} = vi.hoisted(() => ({
    mockStoreState: {
        user: {id: 'user-1', name: 'Alice Customer', permissions: []},
    },
}));

vi.mock('@/store/useUserStore', () => ({
    useUserStore: (selector) => (selector ? selector(mockStoreState) : mockStoreState),
}));

vi.mock('@/common/toastify.js', () => ({
    toastify: vi.fn(),
}));

const renderChatMessages = (chat) =>
    render(
        <MemoryRouter
            initialEntries={['/chats/chat-1']}
            future={{v7_relativeSplatPath: true, v7_startTransition: true}}
        >
            <Routes>
                <Route
                    path="/chats/:id"
                    element={
                        <ChatMessages
                            chat={chat}
                            onSendMessage={vi.fn()}
                            handleUserSelectorDialogOpen={vi.fn()}
                            isMobileView={false}
                            fetchNextPage={vi.fn()}
                            hasNextPage={false}
                            isFetchingNextPage={false}
                        />
                    }
                />
                <Route path="/orders/:orderId" element={<div>Order Detail Route</div>}/>
            </Routes>
        </MemoryRouter>
    );

describe('ChatMessages System Message Rendering', () => {
    beforeEach(() => {
        mockStoreState.user = {id: 'user-1', name: 'Alice Customer', permissions: []};
    });

    it('renders CONTENT_TYPE.SYSTEM as a centered notice pill without avatar, isMe styling, or sending spinner', () => {
        const chat = {
            id: 'chat-1',
            name: 'Order Delivery',
            type: CHAT_TYPE.DELIVERY,
            status: CHAT_STATUS.OPEN,
            participants: [
                {id: 'user-1', name: 'Alice Customer'},
                {id: 'courier-1', name: 'David Courier'},
            ],
            messages: [
                {
                    id: 'sys-1',
                    chatId: 'chat-1',
                    senderId: 'user-1',
                    contentType: CONTENT_TYPE.SYSTEM,
                    content: 'Delivery partner David Courier has been assigned.',
                    createdAt: '2026-12-07T04:15:00Z',
                    isTemporary: true,
                    failed: true,
                },
                {
                    id: 'msg-2',
                    chatId: 'chat-1',
                    senderId: 'courier-1',
                    senderName: 'David Courier',
                    contentType: CONTENT_TYPE.TEXT,
                    content: 'On my way!',
                    createdAt: '2026-12-07T04:16:00Z',
                },
            ],
        };

        const {container} = renderChatMessages(chat);

        const noticeText = screen.getByText('Delivery partner David Courier has been assigned.');
        const pill = noticeText.closest('div');
        expect(pill).toHaveClass('bg-slate-100', 'border', 'border-slate-200', 'text-slate-700', 'text-center');
        expect(pill).not.toHaveClass('bg-blue-600', 'text-white');
        expect(pill.querySelector('.animate-spin')).toBeNull();
        expect(screen.queryByText('Failed')).not.toBeInTheDocument();
        expect(screen.getByText('On my way!')).toBeInTheDocument();
        expect(container.querySelector('span.text-\\[10px\\].font-semibold.text-slate-500')).toHaveTextContent('David Courier');
    });

    it('parses /orders/[0-9a-fA-F-]+ paths into clickable React Router links without dangerouslySetInnerHTML', () => {
        const orderPath = '/orders/550e8400-e29b-41d4-a716-446655440000';
        const chat = {
            id: 'chat-1',
            name: 'Aspire Care',
            type: CHAT_TYPE.SUPPORT,
            status: CHAT_STATUS.OPEN,
            participants: [{id: 'user-1', name: 'Alice Customer'}],
            messages: [
                {
                    id: 'sys-2',
                    chatId: 'chat-1',
                    senderId: null,
                    contentType: CONTENT_TYPE.SYSTEM,
                    content: `Support linked to order ${orderPath} <script>alert(1)</script>`,
                    createdAt: '2026-12-07T05:00:00Z',
                },
            ],
        };

        renderChatMessages(chat);

        const orderLink = screen.getByRole('link', {name: orderPath});
        expect(orderLink).toHaveAttribute('href', orderPath);
        expect(orderLink).toHaveClass('text-blue-600', 'hover:underline', 'font-medium');
        expect(screen.getByText(/<script>alert\(1\)<\/script>/)).toBeInTheDocument();

        fireEvent.click(orderLink);
        expect(screen.getByText('Order Detail Route')).toBeInTheDocument();
    });
});
