import {describe, it, expect, vi, beforeEach} from 'vitest';
import {render, screen, waitFor, fireEvent} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import UserSelectorDialog from './UserSelectorDialog';

const {mockGet} = vi.hoisted(() => ({
    mockGet: vi.fn(),
}));

vi.mock('@/services/http/Axios', () => ({
    AuthenticatedAxios: {
        get: mockGet,
    },
}));

const createTestClient = () =>
    new QueryClient({
        defaultOptions: {
            queries: {retry: false},
        },
    });

describe('UserSelectorDialog', () => {
    beforeEach(() => {
        mockGet.mockReset();
    });

    it('queries /users/search for non-admin group chat user picking', async () => {
        mockGet.mockResolvedValue({
            data: {
                data: [
                    {id: 'u-1', name: 'Alice Johnson', image: 'alice.png'},
                    {id: 'u-2', name: 'Bob Builder', image: null},
                ],
            },
        });

        render(
            <QueryClientProvider client={createTestClient()}>
                <UserSelectorDialog
                    isOpen={true}
                    onClose={vi.fn()}
                    preSelecteedUserIds={[]}
                    avoidUserIds={['u-2']}
                    confirmUsersSelection={vi.fn()}
                />
            </QueryClientProvider>
        );

        await waitFor(() => {
            expect(mockGet).toHaveBeenCalledWith('/users/search', {
                params: {name: undefined},
            });
        });

        expect(await screen.findByText('Alice Johnson')).toBeInTheDocument();
        expect(screen.queryByText('Bob Builder')).not.toBeInTheDocument();

        fireEvent.change(screen.getByPlaceholderText('Search users...'), {
            target: {value: 'Alice'},
        });

        await waitFor(() => {
            expect(mockGet).toHaveBeenCalledWith('/users/search', {
                params: {name: 'Alice'},
            });
        });
    });
});
