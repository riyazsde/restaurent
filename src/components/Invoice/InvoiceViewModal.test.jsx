import React from 'react';
import { render, screen } from '@testing-library/react';
import InvoiceViewModal from './InvoiceViewModal';

jest.mock('../../hooks/queries/useMenuItems', () => ({
    useMenuItems: () => ({ getMenuItems: { data: [] } })
}));

jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key, fallback) => fallback || key
    })
}));

describe('InvoiceViewModal unpaid walk-in preview', () => {
    it('does not present a missing payment status as paid', () => {
        render(
            <InvoiceViewModal
                isOpen
                onClose={jest.fn()}
                onPrint={jest.fn()}
                invoice={{
                    invoiceId: 88,
                    tokens: 429,
                    rawItem: {
                        POS_Order_id: 429,
                        items: [{ item_id: 1, item_name: 'Tea', line_total: 500 }],
                        Total: 500
                    }
                }}
                currency="XOF"
                restaurantData={{}}
            />
        );

        expect(screen.getByText('Unpaid')).toBeInTheDocument();
        expect(screen.getAllByText('N/A').length).toBeGreaterThan(0);
        expect(screen.getByText('Walk-in Guest')).toBeInTheDocument();
    });
});
