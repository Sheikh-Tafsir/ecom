import {describe, it, expect, vi, beforeEach} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import AssignCourierDialog from './AssignCourierDialog';

const {mockUseDeliveryMen} = vi.hoisted(() => ({
    mockUseDeliveryMen: vi.fn(),
}));

vi.mock('../hooks/useOrders', () => ({
    useDeliveryMen: mockUseDeliveryMen,
}));

const renderDialog = (props = {}) => {
    const queryClient = new QueryClient({
        defaultOptions: {queries: {retry: false}},
    });
    return render(
        <QueryClientProvider client={queryClient}>
            <AssignCourierDialog
                open={true}
                onOpenChange={vi.fn()}
                order={{id: 'order-1', deliveryManId: 'courier-1'}}
                mode="assign"
                onConfirm={vi.fn()}
                {...props}
            />
        </QueryClientProvider>
    );
};

describe('AssignCourierDialog', () => {
    beforeEach(() => {
        mockUseDeliveryMen.mockReturnValue({
            isLoading: false,
            data: [
                {
                    id: 'courier-1',
                    name: 'Rahim Courier',
                    image: 'https://cdn.example.com/rahim.jpg',
                },
                {
                    id: 'courier-2',
                    name: 'Karim Delivery',
                    image: null,
                },
            ],
        });
    });

    it('shows assigned courier summary while hiding unselected couriers until search input has text', () => {
        renderDialog({order: {id: 'order-1', deliveryManId: 'courier-2'}});

        expect(screen.getByText('Karim Delivery')).toBeInTheDocument();
        expect(screen.getByText('KD')).toBeInTheDocument();
        expect(screen.queryByRole('option', {name: /Rahim Courier/i})).not.toBeInTheDocument();
        expect(screen.getByText(/Type a courier name above to search delivery personnel/i)).toBeInTheDocument();
    });

    it('keeps search list empty before typing, filters matches on input, and submits selection', () => {
        const onConfirm = vi.fn();
        renderDialog({order: {id: 'order-1', deliveryManId: null}, onConfirm});

        expect(screen.queryByRole('option')).not.toBeInTheDocument();

        const searchInput = screen.getByPlaceholderText('Search delivery personnel...');
        fireEvent.change(searchInput, {target: {value: 'Karim'}});

        expect(screen.queryByRole('option', {name: /Rahim Courier/i})).not.toBeInTheDocument();
        const filteredKarim = screen.getByRole('option', {name: /Karim Delivery/i});
        expect(screen.getByText('KD')).toBeInTheDocument();

        fireEvent.click(filteredKarim);
        expect(filteredKarim).toHaveAttribute('aria-selected', 'true');

        fireEvent.click(screen.getByRole('button', {name: /Assign Courier/i}));
        expect(onConfirm).toHaveBeenCalledWith({
            deliveryManId: 'courier-2',
            comment: undefined,
        });
    });

    it('shows empty state and resets back to idle prompt when clearing unmatched query', () => {
        renderDialog({order: {id: 'order-1', deliveryManId: null}});

        const searchInput = screen.getByPlaceholderText('Search delivery personnel...');
        fireEvent.change(searchInput, {target: {value: 'Nonexistent'}});

        expect(screen.getByText(/No delivery personnel match/i)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: /Clear search/i}));

        expect(screen.getByText(/Type a courier name above to search delivery personnel/i)).toBeInTheDocument();
        expect(screen.queryByRole('option')).not.toBeInTheDocument();
    });
});
