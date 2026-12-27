import {
    getInvoicePaymentReference,
    getInvoiceTotal,
    getLocalizedDiningOption,
    getLocalizedPaymentStatus
} from './invoiceDisplayUtils';

describe('invoice saved fields', () => {
    it('prefers the saved invoice total and falls back to total_price', () => {
        expect(getInvoiceTotal({ Total: 2500, total_price: 2750 })).toBe(2500);
        expect(getInvoiceTotal({ total_price: 2500, Order_id: { Total: 2750 } })).toBe(2500);
    });

    it('reads the payment reference from invoice response fields', () => {
        expect(getInvoicePaymentReference({ payment_reference: 'QA-CASH-105' })).toBe('QA-CASH-105');
    });
});

describe('invoice localized labels', () => {
    const translate = (key, fallback) => ({
        'diningOptions.dineIn': 'Sur place',
        'diningOptions.takeaway': 'À emporter',
        'diningOptions.delivery': 'Livraison',
        'table.success': 'Succès',
        'table.paid': 'Payée',
        'table.unpaid': 'Impayée',
        'table.pending': 'En attente',
        'table.failed': 'Échoué',
        'table.cancelled': 'Annulé'
    }[key] || fallback);

    it('localizes known dining options while preserving unknown values', () => {
        expect(getLocalizedDiningOption('Dine in', translate)).toBe('Sur place');
        expect(getLocalizedDiningOption('Take_Away', translate)).toBe('À emporter');
        expect(getLocalizedDiningOption('Delivery', translate)).toBe('Livraison');
        expect(getLocalizedDiningOption('Curbside', translate)).toBe('Curbside');
    });

    it('localizes known payment states while preserving unknown values', () => {
        expect(getLocalizedPaymentStatus('Success', translate)).toBe('Succès');
        expect(getLocalizedPaymentStatus('Pending', translate)).toBe('En attente');
        expect(getLocalizedPaymentStatus('paid', translate)).toBe('Payée');
        expect(getLocalizedPaymentStatus('Refunded', translate)).toBe('Refunded');
    });
});
