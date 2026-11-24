import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { OrderCard } from './Orders';

jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: key => ({
            'status.preparing': 'En préparation avec une longue traduction de statut',
            'status.completed': 'Commande terminée avec succès'
        }[key] || key)
    })
}));

jest.mock('../../hooks/queries/useOrders', () => ({
    useUpdateOrderStatus: () => ({ mutateAsync: jest.fn() }),
    useUpdateOrderItemStatus: () => ({ mutateAsync: jest.fn() })
}));

const longItemName = 'Desserts House Special with Chocolate, Caramel and Fresh Berries';
const longStatus = 'En préparation avec une longue traduction de statut';
const order = {
    POS_Order_id: 100,
    Order_Status: 'Completed',
    items: [{
        item_id: 1,
        item_Quentry: 2,
        item_status: 'Preparing',
        Item: {
            item_name: longItemName,
            'item-name': longItemName,
            'item-price': 1200
        }
    }]
};

describe('OrderCard item/status layout', () => {
    const originalWidth = window.innerWidth;

    afterEach(() => {
        Object.defineProperty(window, 'innerWidth', { configurable: true, value: originalWidth });
    });

    it.each([375, 1920])('keeps long item names and translated statuses in separate wrapping columns at %s px', width => {
        Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
        render(<OrderCard order={order} paymentOptions={[]} />);

        const itemName = screen.getByText(longItemName);
        const itemRow = itemName.closest('li');
        const status = within(itemRow).getByText(longStatus);

        expect(itemRow).toHaveClass('grid');
        expect(itemRow.className).toContain('grid-cols-[minmax(0,1fr)_minmax(5rem,7rem)]');
        expect(itemRow.children[0]).toContainElement(itemName);
        expect(itemRow.children[1]).toContainElement(status);
        expect(status).toHaveClass('break-words');
        expect(status).toHaveClass('[overflow-wrap:anywhere]');
    });
});
