import {
    buildPaymentTypePayload,
    getPaymentTypeDescription,
    getPaymentTypeId,
    getPaymentTypeName
} from './paymentTypeUtils';

describe('payment type tender mappings', () => {
    it('creates a payload with the description in nested and root fields', () => {
        const payload = buildPaymentTypePayload({
            Name: 'QA Cash1031',
            Details: 'Audit test tender - no external processing',
            Status: true
        });

        expect(payload.Name).toBe('QA Cash1031');
        expect(payload.Details).toBe('Audit test tender - no external processing');
        expect(payload.nodes).toBe('Audit test tender - no external processing');
        expect(payload.PaymentOption[0].Details).toBe('Audit test tender - no external processing');
        expect(payload.PaymentOption[0].description).toBe('Audit test tender - no external processing');
    });

    it('reads the description for list and edit mappings from supported response shapes', () => {
        const tender = {
            payment_type_id: 1031,
            Name: 'QA Cash1031',
            PaymentOption: [{
                option: 'QA Cash1031',
                Details: 'Audit test tender - no external processing'
            }]
        };

        expect(getPaymentTypeId(tender)).toBe(1031);
        expect(getPaymentTypeName(tender)).toBe('QA Cash1031');
        expect(getPaymentTypeDescription(tender)).toBe('Audit test tender - no external processing');
    });

    it('preserves the description through edit payload mapping', () => {
        const tender = {
            id: 1031,
            Name: 'QA Cash1031',
            Details: 'Audit test tender - no external processing'
        };
        const payload = buildPaymentTypePayload(tender);

        expect(getPaymentTypeDescription(payload)).toBe('Audit test tender - no external processing');
    });
});
