import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import InvoiceViewModal from './InvoiceViewModal';

jest.mock('../../hooks/queries/useMenuItems', () => ({
    useMenuItems: () => ({ getMenuItems: { data: [] } })
}));

jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key, options) => {
            const translated = {
                'diningOptions.dineIn': 'Sur place',
                'table.success': 'Succès'
            }[key];
            if (translated) return translated;
            if (typeof options === 'string') return options;
            const template = options?.defaultValue || key;
            return template.replace(/\{\{(\w+)\}\}/g, (_, name) => options?.[name] ?? `{{${name}}}`);
        }
    })
}));

describe('InvoiceViewModal unpaid walk-in preview', () => {
    it('offers payment for an unpaid invoice and starts the supplied payment action', () => {
        const onTakePayment = jest.fn();
        render(
            <InvoiceViewModal
                isOpen
                onClose={jest.fn()}
                onPrint={jest.fn()}
                onTakePayment={onTakePayment}
                invoice={{
                    invoiceId: 88,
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

        fireEvent.click(screen.getByRole('button', { name: 'Take Payment' }));

        expect(onTakePayment).toHaveBeenCalledTimes(1);
    });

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

    it('localizes dining options and successful payment states in the printable invoice', () => {
        render(
            <InvoiceViewModal
                isOpen
                onClose={jest.fn()}
                onPrint={jest.fn()}
                invoice={{
                    invoiceId: 90,
                    deliveryType: 'Dine in',
                    rawItem: {
                        payment_status: 'Success',
                        items: [{ item_id: 1, item_name: 'Tea', line_total: 500 }],
                        Total: 500
                    }
                }}
                currency="XOF"
                restaurantData={{}}
            />
        );

        expect(screen.getByText('Sur place')).toBeInTheDocument();
        expect(screen.getByText('Succès')).toBeInTheDocument();
    });

    it('uses the saved invoice total instead of recalculating it from item details', () => {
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
        expect(screen.getByText('Unit price: 7,500 XOF')).toBeInTheDocument();
        expect(screen.getByText('Line total: 7,500 XOF')).toBeInTheDocument();
        expect(screen.getByText('4,125 XOF')).toBeInTheDocument();
        expect(screen.queryByText('7,875 XOF')).not.toBeInTheDocument();
    });

    it('shows the saved tax basis and rate without recalculating it from current settings', () => {
        render(
            <InvoiceViewModal
                isOpen
                onClose={jest.fn()}
                onPrint={jest.fn()}
                invoice={{
                    invoiceId: 90,
                    rawItem: {
                        POS_Order_id: 426,
                        SubTotal: 4250,
                        Tax: 338,
                        Discount: 250,
                        Total: 4338,
                        Tax_Breakdown: [{
                            title: 'Demo Tax',
                            rate: 8,
                            type: 'Exclusive',
                            taxableBasis: 4250,
                            taxAmount: 338
                        }],
                        items: [{ item_id: 1, item_name: 'Coffee', item_price: 2500, line_total: 2500 }]
                    }
                }}
                currency="XOF"
                restaurantData={{}}
            />
        );

        expect(screen.getByText('Demo Tax (8%)')).toBeInTheDocument();
        expect(screen.getByText('Taxable basis: 4,250 XOF')).toBeInTheDocument();
        expect(screen.getByText('Tax added to item prices')).toBeInTheDocument();
        expect(screen.getByText(/Applied discounts are calculated/)).toBeInTheDocument();
        expect(screen.getByText('-250 XOF')).toBeInTheDocument();
    });

    it('does not infer tax detail for a historical invoice without a saved breakdown', () => {
        render(
            <InvoiceViewModal
                isOpen
                onClose={jest.fn()}
                onPrint={jest.fn()}
                invoice={{
                    invoiceId: 90,
                    rawItem: {
                        POS_Order_id: 426,
                        SubTotal: 4250,
                        Tax: 338,
                        Total: 4588,
                        items: [{ item_id: 1, item_name: 'Coffee', line_total: 4250 }]
                    }
                }}
                currency="XOF"
                restaurantData={{}}
            />
        );

        expect(screen.getByText(/Tax rate and taxable basis were not stored/)).toBeInTheDocument();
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

    it('shows the API customer name and payment reference with the saved total_price', () => {
        render(
            <InvoiceViewModal
                isOpen
                onClose={jest.fn()}
                onPrint={jest.fn()}
                invoice={{
                    invoiceId: 105,
                    rawItem: {
                        invoice_id: 105,
                        customer_name: 'QA Customer',
                        payment_reference: 'QA-CASH-105',
                        SubTotal: 2500,
                        Tax: 250,
                        Discount: 250,
                        total_price: 2500,
                        payment_status: 'Paid'
                    }
                }}
                currency="XOF"
                restaurantData={{}}
            />
        );

        expect(screen.getByText('QA Customer')).toBeInTheDocument();
        expect(screen.getByText('QA-CASH-105')).toBeInTheDocument();
        expect(screen.getAllByText('2,500 XOF')).toHaveLength(2);
        expect(screen.queryByText('2,750 XOF')).not.toBeInTheDocument();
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

const formatExpectedLocalTime = () => new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
    timeZoneName: 'short'
}).format(new Date('2026-11-16T09:57:55.000Z'));
