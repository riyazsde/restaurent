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
            Total: 500,
            items: orderPayload.items
        });
        expect(preview.rawItem.order.payment_status).toBe('Unpaid');
        expect(preview.rawItem).not.toHaveProperty('Customer_id');
        expect(preview.rawItem).not.toHaveProperty('Table_id');
    });
});
