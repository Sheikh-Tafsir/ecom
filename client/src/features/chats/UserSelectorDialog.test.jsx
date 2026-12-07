import {describe, it, expect, vi, beforeEach} from 'vitest';
import {render, screen, waitFor, fireEvent} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import UserSelectorDialog from './UserSelectorDialog';

const {mockGet, mockStoreState} = vi.hoisted(() => ({
    mockGet: vi.fn(),
    mockStoreState: {
        user: {id: 'admin-self', name: 'Current Admin'},
    },
}));

vi.mock('@/services/http/Axios', () => ({
    AuthenticatedAxios: {
        get: mockGet,
    },
}));

vi.mock('@/services/http/Axios.js', () => ({
    AuthenticatedAxios: {
        get: mockGet,
    },
}));

vi.mock('@/store/useUserStore', () => ({
    useUserStore: (selector) => (selector ? selector(mockStoreState) : mockStoreState),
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

    it('queries Store Staff endpoints only (never /users/search) and filters staff for group creation', async () => {
        mockGet.mockImplementation((url) => {
            if (url === '/users/staff/admins') {
                return Promise.resolve({
                    data: {
                        data: [
                            {id: 'admin-self', name: 'Current Admin', image: null},
                            {id: 'u-1', name: 'Alice Admin', image: 'alice.png'},
                            {id: 'u-2', name: 'Bob Excluded', image: null},
                        ],
                    },
                });
            }
            if (url === '/users/staff/delivery-men') {
                return Promise.resolve({
                    data: {
                        data: [
                            {id: 'c-1', name: 'David Courier', image: null},
                        ],
                    },
                });
            }
            return Promise.resolve({data: {data: []}});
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
            expect(mockGet).toHaveBeenCalledWith('/users/staff/admins');
            expect(mockGet).toHaveBeenCalledWith('/users/staff/delivery-men');
        });
        expect(mockGet).not.toHaveBeenCalledWith('/users/search', expect.anything());

        expect(await screen.findByText('Alice Admin')).toBeInTheDocument();
        expect(screen.getByText('David Courier')).toBeInTheDocument();
        expect(screen.queryByText('Current Admin')).not.toBeInTheDocument();
        expect(screen.queryByText('Bob Excluded')).not.toBeInTheDocument();

        fireEvent.change(screen.getByPlaceholderText('Search store team...'), {
            target: {value: 'David'},
        });

        expect(screen.getByText('David Courier')).toBeInTheDocument();
        expect(screen.queryByText('Alice Admin')).not.toBeInTheDocument();
    });
});
