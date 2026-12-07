import {describe, it, expect, vi, beforeEach} from 'vitest';
import {render, screen, fireEvent, waitFor} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {PERMISSION} from '@/constants/auth.constants';

const mockPost = vi.fn();
const mockNavigate = vi.fn();

const mockStoreState = {
    user: null,
};

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');
    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

vi.mock('@/store/useUserStore', () => ({
    useUserStore: (selector) => (typeof selector === 'function' ? selector(mockStoreState) : mockStoreState),
}));

vi.mock('@/services/http/Axios.js', () => ({
    AuthenticatedAxios: {
        post: (...args) => mockPost(...args),
    },
}));

import SupportLauncher from './SupportLauncher';

const renderLauncher = (route = '/products/prod-1') => {
    const queryClient = new QueryClient({
        defaultOptions: {
            queries: {retry: false},
            mutations: {retry: false},
        },
    });
    return render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter initialEntries={[route]}>
                <SupportLauncher/>
            </MemoryRouter>
        </QueryClientProvider>
    );
};

describe('SupportLauncher', () => {
    beforeEach(() => {
        mockPost.mockReset();
        mockNavigate.mockReset();
        mockStoreState.user = null;
    });

    it('renders Aspire Care button on product detail page for logged-in customer and opens support chat', async () => {
        mockStoreState.user = {
            id: 'cust-1',
            name: 'Alice Customer',
            permissions: [],
        };
        mockPost.mockResolvedValue({
            data: {data: {id: 'sup-1'}},
        });

        renderLauncher('/products/prod-1');

        const button = screen.getByRole('button', {name: /open aspire care support/i});
        expect(button).toBeInTheDocument();
        expect(button.parentElement.className).toContain('bottom-6');

        fireEvent.click(button);

        await waitFor(() => {
            expect(mockPost).toHaveBeenCalledWith('/chats/support', {});
            expect(mockNavigate).toHaveBeenCalledWith('/chats/sup-1');
        });
    });

    it('offsets above the AI filter button on /products catalog route', () => {
        mockStoreState.user = {
            id: 'cust-1',
            name: 'Alice Customer',
            permissions: [],
        };

        renderLauncher('/products');

        const button = screen.getByRole('button', {name: /open aspire care support/i});
        expect(button.parentElement.className).toContain('bottom-[4.75rem]');
    });

    it('redirects guests to login when Aspire Care button is clicked', () => {
        mockStoreState.user = null;

        renderLauncher('/products/prod-1');

        fireEvent.click(screen.getByRole('button', {name: /open aspire care support/i}));
        expect(mockNavigate).toHaveBeenCalledWith('/auth/login', expect.objectContaining({state: expect.any(Object)}));
        expect(mockPost).not.toHaveBeenCalled();
    });

    it('hides launcher on /chats and for admin / delivery users', () => {
        mockStoreState.user = {id: 'cust-1', permissions: []};
        const {unmount} = renderLauncher('/chats');
        expect(screen.queryByRole('button', {name: /open aspire care support/i})).not.toBeInTheDocument();
        unmount();

        mockStoreState.user = {id: 'admin-1', permissions: [PERMISSION.ADMIN_ACCESS]};
        const adminView = renderLauncher('/products/prod-1');
        expect(screen.queryByRole('button', {name: /open aspire care support/i})).not.toBeInTheDocument();
        adminView.unmount();

        mockStoreState.user = {id: 'courier-1', permissions: [PERMISSION.DELIVERY_MAN_ACCESS]};
        renderLauncher('/products/prod-1');
        expect(screen.queryByRole('button', {name: /open aspire care support/i})).not.toBeInTheDocument();
    });
});
