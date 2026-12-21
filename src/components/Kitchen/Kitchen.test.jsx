import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import Kitchen from './Kitchen';

const mockUpdateOrderStatus = jest.fn();
const mockUpdateItemStatus = jest.fn();
const mockRefetchKitchen = jest.fn();
let mockKitchenOrders = [];

jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key, options) => ({
            'status.cancelled': 'Cancelled',
            'status.preparing': 'Preparing',
            'status.ready': 'Ready',
            'card.ready': 'Ready'
        }[key] || options?.defaultValue || key)
    })
}));

jest.mock('../../store/searchStore', () => ({
    useSearchStore: () => ({ searchQuery: '', setSearchPlaceholder: jest.fn() })
}));

jest.mock('../../hooks/queries/useKitchen', () => ({
    useKitchenOrders: () => ({
        data: mockKitchenOrders,
        isLoading: false,
        isFetching: false,
        refetch: mockRefetchKitchen
    }),
    useUpdateOrderStatus: () => ({ mutateAsync: mockUpdateOrderStatus }),
    useUpdateItemStatus: () => ({ mutateAsync: mockUpdateItemStatus })
}));

jest.mock('../../hooks/queries/useTables', () => ({
    useTables: () => ({ getTables: { data: [] } })
}));

jest.mock('react-toastify', () => ({
    toast: { success: jest.fn(), error: jest.fn() }
}));

const makeOrder = (orderStatus, itemStatuses) => ({
    POS_Order_id: 44,
    Dining_Option: 'Takeaway',
    Order_Status: orderStatus,
    items: itemStatuses.map((status, index) => ({
        item_id: index + 1,
        item_Quentry: 1,
        item_status: status,
        Item: { item_name: `Test item ${index + 1}` }
    }))
});

describe('Kitchen Ready transitions', () => {
    beforeEach(() => {
        mockUpdateOrderStatus.mockReset().mockResolvedValue({});
        mockUpdateItemStatus.mockReset().mockResolvedValue({});
        mockRefetchKitchen.mockReset().mockResolvedValue({});
    });

    it('uses the API table name and never displays the global table ID in the ticket title', () => {
        mockKitchenOrders = [{
            ...makeOrder('Preparing', ['Preparing']),
            Dining_Option: 'Dine in',
            Table: { 'Table-name': 'Table 3' },
            Table_id: 56
        }];

        render(<Kitchen />);

        expect(screen.getByRole('heading', { name: 'Dine in / Table 3' })).toBeInTheDocument();
    });

    it('disables Ready and sends no mutation for a cancelled ticket', () => {
        mockKitchenOrders = [makeOrder('Cancelled', ['Cancelled'])];

        render(<Kitchen />);

        const readyAction = screen.getByRole('button', { name: 'Cancelled' });
        expect(readyAction).toBeDisabled();
        fireEvent.click(readyAction);

        expect(mockUpdateOrderStatus).not.toHaveBeenCalled();
        expect(mockUpdateItemStatus).not.toHaveBeenCalled();
    });

    it('does not reactivate cancelled items when the remaining ticket is marked Ready', async () => {
        mockKitchenOrders = [makeOrder('Preparing', ['Cancelled', 'Preparing'])];

        render(<Kitchen />);
        fireEvent.click(screen.getByRole('button', { name: 'Ready' }));

        await waitFor(() => expect(mockUpdateOrderStatus).toHaveBeenCalledWith({
            id: 44,
            Order_Status: 'Ready'
        }));
        await waitFor(() => expect(mockUpdateItemStatus).toHaveBeenCalledTimes(1));
        expect(mockUpdateItemStatus).toHaveBeenCalledWith({
            id: 44,
            item_id: 2,
            item_status: 'Ready'
        });
    });

    it('blocks a ticket whose items are all cancelled, even when the order status is stale', () => {
        mockKitchenOrders = [makeOrder('Preparing', ['Cancelled', 'Cancelled'])];

        render(<Kitchen />);

        const cancelledAction = screen.getByRole('button', { name: 'Cancelled' });
        expect(cancelledAction).toBeDisabled();
        fireEvent.click(cancelledAction);

        expect(mockUpdateOrderStatus).not.toHaveBeenCalled();
        expect(mockUpdateItemStatus).not.toHaveBeenCalled();
    });
});
