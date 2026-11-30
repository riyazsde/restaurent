import {
    buildGeneratedPosInvoicePreview,
    getDefaultDiningOption
} from './posBilling';

describe('POS billing defaults and invoice preview', () => {
    it('uses the configured dining default or falls back to dine in', () => {
        expect(getDefaultDiningOption({ default_dining_option: 'Take Away' })).toBe('Take Away');
        expect(getDefaultDiningOption({})).toBe('Dine in');
    });

    it('builds an unpaid walk-in invoice preview without a table assignment', () => {
        const orderPayload = {
            Dining_Option: 'Dine in',
            items: [{ item_id: 1, item_name: 'Tea', line_total: 500 }],
            SubTotal: 500,
            Tax: 0,
            Total: 500
        };
        const preview = buildGeneratedPosInvoicePreview({
            invoiceResponse: { success: true, data: { Invoices_id: 88 } },
            orderId: 429,
            orderPayload,
            tableName: 'No table assigned',
            walkInLabel: 'Walk-in Customer',
            noTableLabel: 'No table assigned',
            createdAt: '2026-11-25T10:00:00.000Z'
        });

        expect(preview.invoiceId).toBe(88);
        expect(preview.customerType).toBe('Walk-in Customer');
        expect(preview.table).toBe('No table assigned');
        expect(preview.rawItem).toMatchObject({
            POS_Order_id: 429,
            payment_status: 'Unpaid',
            Dining_Option: 'Dine in',
            SubTotal: 500,
            Tax: 0,
            Tax_Breakdown: [],
            Total: 500,
            items: orderPayload.items
        });
        expect(preview.rawItem.order.payment_status).toBe('Unpaid');
        expect(preview.rawItem).not.toHaveProperty('Customer_id');
        expect(preview.rawItem).not.toHaveProperty('Table_id');
    });

    it('keeps the created order snapshot when generated invoice data is stale', () => {
        const orderPayload = {
            Dining_Option: 'Dine in',
            items: [{
                item_id: 25,
                item_price: 3750,
                variant_price: 3750,
                addon_price: 0,
                unit_price: 7500,
                line_total: 7500
            }],
            SubTotal: 7500,
            Tax: 375,
            Total: 7875
        };
        const taxBreakdown = [{
            id: 'tax-5',
            title: 'Demo Tax',
            rate: 5,
            type: 'Exclusive',
            taxableBasis: 7500,
            taxAmount: 375
        }];
        const preview = buildGeneratedPosInvoicePreview({
            invoiceResponse: {
                success: true,
                data: {
                    Invoices_id: 77,
                    items: [{ item_id: 25, item_price: 3750, line_total: 3750 }],
                    SubTotal: 3750,
                    Tax: 375,
                    Total: 4125
                }
            },
            orderId: 383,
            orderPayload,
            taxBreakdown,
            tableName: 'Table 1',
            walkInLabel: 'Walk-in Customer',
            noTableLabel: 'No table assigned'
        });

        expect(preview.rawItem).toMatchObject({
            SubTotal: 7500,
            Tax: 375,
            Tax_Breakdown: taxBreakdown,
            Total: 7875,
            items: orderPayload.items
        });
        expect(preview.rawItem.order).toMatchObject({
            SubTotal: 7500,
            Tax: 375,
            Tax_Breakdown: taxBreakdown,
            Total: 7875,
            items: orderPayload.items
        });
    });

    it('preserves the server-applied discount and final total in invoice snapshots', () => {
        const discounts = [{
            type: 'coupon',
            coupon_code: 'WELCOME10',
            amount: 500,
            basis_amount: 4988
        }];
        const preview = buildGeneratedPosInvoicePreview({
            invoiceResponse: { success: true, data: { Invoices_id: 89 } },
            orderId: 430,
            orderPayload: {
                Dining_Option: 'Take Away',
                items: [{ item_id: 1, item_name: 'Tea', line_total: 5000 }],
                SubTotal: 4500,
                Tax: 488,
                Discount: 500,
                discounts,
                Total: 4488
            },
            tableName: 'No table assigned',
            walkInLabel: 'Walk-in Customer',
            noTableLabel: 'No table assigned'
        });

        expect(preview.rawItem).toMatchObject({
            SubTotal: 4500,
            Tax: 488,
            Discount: 500,
            discounts,
            Total: 4488
        });
        expect(preview.rawItem.order).toMatchObject({
            Discount: 500,
            discounts,
            Total: 4488
        });
    });
});
