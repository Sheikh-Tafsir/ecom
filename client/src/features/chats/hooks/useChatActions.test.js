import { createElement } from 'react';
import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { AuthenticatedAxios } from '@/services/http/Axios.js';
import { queryKeys } from '@/services/reactQuery/queryKeys';
import { useChatActions } from './useChatActions';

vi.mock('@/common/toastify.js', () => ({
  toastify: vi.fn(),
}));

describe('useChatActions', () => {
  it('adds optimistic message, reconciles persisted response, and updates chat sidebar order', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    queryClient.setQueryData(queryKeys.chats.all, [
      { id: 'chat-1', lastMessage: 'older', unreadMessage: 2 },
      { id: 'chat-2', lastMessage: 'active-prev', unreadMessage: 1 },
    ]);

    const postSpy = vi.spyOn(AuthenticatedAxios, 'post').mockResolvedValueOnce({
      data: {
        data: {
          id: 'msg-99',
          chatId: 'chat-2',
          content: 'Hello world',
          contentType: 'TEXT',
          senderId: 'user-1',
          createdAt: '2026-11-27T00:00:00Z',
        },
      },
    });

    const updateChatOnMessage = vi.fn();
    const onNewChat = vi.fn();
    const wrapper = ({ children }) => createElement(QueryClientProvider, { client: queryClient }, children);

    const { result } = renderHook(
      () => useChatActions('chat-2', 'user-1', updateChatOnMessage, onNewChat),
      { wrapper }
    );

    await act(async () => {
      await result.current.handleSendMessage('  Hello world  ', null, null);
    });

    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(postSpy.mock.calls[0][0]).toBe('/chats/chat-2/messages');
    const sentTempId = postSpy.mock.calls[0][1].tempId;
    expect(sentTempId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    expect(postSpy.mock.calls[0][2]).toMatchObject({
      headers: { 'Idempotency-Key': sentTempId },
    });
    expect(updateChatOnMessage).toHaveBeenCalledTimes(2);
    expect(updateChatOnMessage.mock.calls[0][0]).toMatchObject({
      content: 'Hello world',
      isTemporary: true,
    });
    expect(updateChatOnMessage.mock.calls[1][0]).toMatchObject({
      id: 'msg-99',
      isTemporary: false,
    });

    const updatedChats = queryClient.getQueryData(queryKeys.chats.all);
    expect(updatedChats[0]).toMatchObject({
      id: 'chat-2',
      lastMessage: 'Hello world',
      lastSentId: 'msg-99',
      unreadMessage: 0,
    });
  });

  it('marks optimistic message failed on HTTP error', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    let capturedTempId;
    const updateChatOnMessage = vi.fn((msg) => {
      if (msg.isTemporary) {
        capturedTempId = msg.tempId;
        queryClient.setQueryData(queryKeys.chats.selected('chat-2'), {
          pages: [{ messages: [msg] }],
        });
      }
    });

    vi.spyOn(AuthenticatedAxios, 'post').mockRejectedValueOnce(new Error('Network fail'));
    const wrapper = ({ children }) => createElement(QueryClientProvider, { client: queryClient }, children);

    const { result } = renderHook(
      () => useChatActions('chat-2', 'user-1', updateChatOnMessage, vi.fn()),
      { wrapper }
    );

    await act(async () => {
      await result.current.handleSendMessage('Failed msg', null, null);
    });

    const thread = queryClient.getQueryData(queryKeys.chats.selected('chat-2'));
    expect(thread.pages[0].messages[0]).toMatchObject({
      tempId: capturedTempId,
      isTemporary: false,
      failed: true,
    });
  });
});
