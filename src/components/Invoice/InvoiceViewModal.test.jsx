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
                    customerType: 'Client N/D',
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

    it('reconciles an invoice from saved variant components instead of stale line totals', () => {
        render(
            <InvoiceViewModal
                isOpen
                onClose={jest.fn()}
                onPrint={jest.fn()}
                invoice={{
                    invoiceId: 77,
                    tokens: 383,
                    rawItem: {
                        POS_Order_id: 383,
                        SubTotal: 3750,
                        Tax: 375,
                        Total: 4125,
                        items: [{
                            item_id: 25,
                            item_name_snapshot: 'Fresh Lime Soda',
                            item_Quentry: 1,
                            item_price: 3750,
                            variant_price: 3750,
                            addon_price: 0,
                            unit_price: 3750,
                            line_total: 3750,
                            item_Variants_id: 19,
                            Variant: { Variants: 'Regular Glass' }
                        }]
                    }
                }}
                currency="XOF"
                restaurantData={{}}
            />
        );

        expect(screen.getByText('Variant: Regular Glass')).toBeInTheDocument();
        expect(screen.getByText('Unit price: 7500 XOF')).toBeInTheDocument();
        expect(screen.getByText('Line total: 7500 XOF')).toBeInTheDocument();
        expect(screen.getByText('7500 XOF')).toBeInTheDocument();
        expect(screen.getByText('7875 XOF')).toBeInTheDocument();
    });

    it('uses the saved order customer when invoice customer fields contain a placeholder', () => {
        render(
            <InvoiceViewModal
                isOpen
                onClose={jest.fn()}
                onPrint={jest.fn()}
                invoice={{
                    invoiceId: 77,
                    customerType: 'N/D',
                    rawItem: {
                        Invoices_id: 77,
                        POS_Order_id: 383,
                        Order_id: {
                            Customer_id: {
                                Customer_id: 31,
                                Name: 'QA RETEST1116'
                            }
                        },
                        items: [{ item_id: 1, item_name: 'Tea', line_total: 500 }],
                        Total: 500
                    }
                }}
                currency="XOF"
                restaurantData={{}}
            />
        );

        expect(screen.getByText('QA RETEST1116')).toBeInTheDocument();
        expect(screen.queryByText('N/D')).not.toBeInTheDocument();
    });

    it('labels invoice timestamps as device-local time and includes the timezone', () => {
        render(
            <InvoiceViewModal
                isOpen
                onClose={jest.fn()}
                onPrint={jest.fn()}
                invoice={{
                    invoiceId: 77,
                    rawItem: {
                        Invoices_id: 77,
                        POS_Order_id: 383,
                        Date: '2026-11-16T09:57:55.000Z',
                        items: [{ item_id: 1, item_name: 'Tea', line_total: 500 }],
                        Total: 500
                    }
                }}
                currency="XOF"
                restaurantData={{}}
            />
        );

        expect(screen.getByText('Device local time')).toBeInTheDocument();
        expect(screen.getByText(formatExpectedLocalTime())).toBeInTheDocument();
    });
});

const formatExpectedLocalTime = () => new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    timeZoneName: 'short'
}).format(new Date('2026-11-16T09:57:55.000Z'));
