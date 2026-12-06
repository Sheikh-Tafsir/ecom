import {describe, it, expect, vi, beforeEach} from 'vitest';
import {render, screen, fireEvent, waitFor} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import StockDetails from './StockDetails';
import {PERMISSION} from '@/constants/auth.constants';
import {useUserStore} from '@/store/useUserStore';

const {mockGet, mockPut} = vi.hoisted(() => ({
    mockGet: vi.fn(),
    mockPut: vi.fn(),
}));

vi.mock('@/services/http/Axios', () => ({
    AuthenticatedAxios: {
        get: mockGet,
        post: vi.fn(),
        put: mockPut,
        delete: vi.fn(),
    },
}));

vi.mock('@/common/toastify.js', () => ({
    toastify: vi.fn(),
}));

const createClient = () =>
    new QueryClient({
        defaultOptions: {queries: {retry: false}},
    });

const sampleStock = {
    id: 'stock-1',
    totalCost: 250,
    createdAt: '2026-12-01T10:00:00Z',
    items: [
        {
            id: 'item-1',
            stockId: 'stock-1',
            productId: 'prod-1',
            productName: 'Mechanical Keyboard',
            quantity: 10,
            remaining: 7,
            purchasePrice: 25,
            subtotal: 250,
        },
    ],
};

const renderStockDetails = () =>
    render(
        <QueryClientProvider client={createClient()}>
            <MemoryRouter initialEntries={['/stocks/stock-1']}>
                <Routes>
                    <Route path="/stocks/:id" element={<StockDetails/>}/>
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>
    );

describe('StockDetails', () => {
    beforeEach(() => {
        mockGet.mockReset();
        mockPut.mockReset();
        mockGet.mockResolvedValue({data: {data: sampleStock}});
        mockPut.mockResolvedValue({data: {data: sampleStock}});
    });

    it('renders Add Item, Edit Batch, and per-item Edit buttons for SUPER_ADMIN_ACCESS', async () => {
        useUserStore.setState({
            user: {id: 'u-super', permissions: [PERMISSION.SUPER_ADMIN_ACCESS]},
            isAuthenticated: true,
        });

        renderStockDetails();

        expect(await screen.findByText('Mechanical Keyboard')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /add item/i})).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /edit batch/i})).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Edit Mechanical Keyboard'})).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: /edit batch/i}));
        const qtyInput = screen.getByLabelText('Quantity for Mechanical Keyboard');
        expect(qtyInput).toHaveAttribute('min', '3');
        fireEvent.change(qtyInput, {target: {value: '12'}});
        fireEvent.click(screen.getByRole('button', {name: /save batch/i}));

        await waitFor(() => {
            expect(mockPut).toHaveBeenCalledWith('/stocks/stock-1', {
                items: [{id: 'item-1', quantity: 12, purchasePrice: 25}],
            });
        });
    });

    it('hides stock mutation controls for read-only ADMIN_ACCESS users', async () => {
        useUserStore.setState({
            user: {id: 'u-admin', permissions: [PERMISSION.ADMIN_ACCESS]},
            isAuthenticated: true,
        });

        renderStockDetails();

        expect(await screen.findByText('Mechanical Keyboard')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /add item/i})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /edit batch/i})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Edit Mechanical Keyboard'})).not.toBeInTheDocument();
    });
});
