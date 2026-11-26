import {
    getInvoiceCustomerName,
    getInvoiceOrderId,
    isPlaceholderInvoiceCustomerLabel
} from './invoiceCustomer';

describe('invoice customer identity', () => {
    it('resolves the saved order customer through a populated customer reference', () => {
        const invoice = {
            Invoices_id: 77,
            Order_id: {
                POS_Order_id: 383,
                Customer_id: {
                    Customer_id: 31,
                    Name: 'QA RETEST1116'
                }
            }
        };

        expect(getInvoiceCustomerName(invoice)).toBe('QA RETEST1116');
        expect(getInvoiceOrderId(invoice)).toBe(383);
    });

    it('does not treat an unpopulated customer id or a not-available label as a name', () => {
        expect(getInvoiceCustomerName({ Customer_id: 31 })).toBeNull();
        expect(isPlaceholderInvoiceCustomerLabel('Client N/D')).toBe(true);
    });
});
