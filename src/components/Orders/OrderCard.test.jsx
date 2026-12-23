import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { OrderCard } from './Orders';

jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key, values = {}) => ({
            'status.preparing': 'En préparation avec une longue traduction de statut',
            'status.completed': 'Commande terminée avec succès',
            'actions.moreOrderActions': 'More actions for order {{order}}',
            'actions.payAndComplete': 'Pay and Complete',
            'actions.printBill': 'Print Bill',
            'actions.closeOrderSummary': 'Close order summary for order {{order}}',
            'actions.decreaseItemQuantity': 'Decrease quantity of {{item}} in order {{order}}',
            'actions.increaseItemQuantity': 'Increase quantity of {{item}} in order {{order}}'
        }[key] || key).replace(/\{\{(\w+)\}\}/g, (_, name) => values[name] || '')
    })
}));

jest.mock('../../hooks/queries/useOrders', () => ({
    useUpdateOrderStatus: () => ({ mutateAsync: jest.fn() }),
    useUpdateOrderItemStatus: () => ({ mutateAsync: jest.fn() })
}));

jest.mock('../POS/modals/PosCheckoutModal', () => {
    const ReactForMock = require('react');
    return ({ isOpen, orderId, orderTotal, onPaymentSuccess }) => isOpen
        ? ReactForMock.createElement(
            'button',
            {
                type: 'button',
                'data-testid': 'checkout-modal',
                'data-order-id': String(orderId),
                'data-order-total': String(orderTotal),
                onClick: onPaymentSuccess
            },
            'Complete checkout'
        )
        : null;
});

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

    it('uses the API table name without duplicating its Table prefix or falling back to Table_id', () => {
        render(
            <OrderCard
                order={{
                    ...order,
                    Dining_Option: 'Dine in',
                    Table: { table_name: 'Table 3' },
                    Table_id: 56
                }}
                paymentOptions={[]}
            />
        );

        expect(screen.getByRole('heading', { name: 'Dine in / Table 3' })).toBeInTheDocument();
    });

    it('gives order summary quantity and close buttons contextual accessible names', () => {
        render(<OrderCard order={order} paymentOptions={[]} />);

        fireEvent.click(screen.getByRole('button', { name: 'More actions for order 100' }));
        fireEvent.click(screen.getByText('Print Bill'));

        expect(screen.getByRole('button', { name: 'Close order summary for order 100' })).toBeInTheDocument();
        expect(screen.getByRole('button', {
            name: `Decrease quantity of ${longItemName} in order 100`
        })).toBeInTheDocument();
        expect(screen.getByRole('button', {
            name: `Increase quantity of ${longItemName} in order 100`
        })).toBeInTheDocument();
    });

    it('does not offer payment again when the order is already paid', () => {
        render(
            <OrderCard
                order={{
                    ...order,
                    payment_status_label: 'Paid',
                    payment_method: 'Mobile_Money'
                }}
                paymentOptions={[]}
            />
        );

        fireEvent.click(screen.getByRole('button', { name: 'More actions for order 100' }));

        expect(screen.queryByText('Pay and Complete')).not.toBeInTheDocument();
    });

    it('uses the verified payment checkout and removes payment actions after success', async () => {
        const onRefresh = jest.fn();
        render(
            <OrderCard
                order={order}
                paymentOptions={[{ Payment_Options_id: 5, option: 'Cash' }]}
                onRefresh={onRefresh}
            />
        );

        fireEvent.click(screen.getByRole('button', { name: 'More actions for order 100' }));
        fireEvent.click(screen.getByText('Pay and Complete'));
        const checkoutButton = screen.getByTestId('checkout-modal');
        expect(checkoutButton).toHaveAttribute('data-order-id', '100');
        expect(checkoutButton).toHaveAttribute('data-order-total', '2400');

        fireEvent.click(checkoutButton);

        await waitFor(() => {
            expect(screen.queryByText('Pay and Complete')).not.toBeInTheDocument();
        });
        expect(onRefresh).toHaveBeenCalled();
    });
});
