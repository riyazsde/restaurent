import {
    findPaymentOption,
    findPaymentOptionId,
    normalizePaymentOptionMethods
} from './paymentOptions';

describe('findPaymentOptionId', () => {
    it('finds a nested cash option without selecting a preceding Stripe option', () => {
        const options = [
            { Payment_Options_id: 1, PaymentOption: [{ option: 'Stripe' }] },
            { Payment_Options_id: 4, PaymentOption: [{ option: 'Cash' }] }
        ];

        expect(findPaymentOptionId(options, 'cash')).toBe(4);
    });

    it('supports direct and object-shaped payment options', () => {
        expect(findPaymentOptionId([
            { Payment_Options_id: 6, option: 'Cash Payment' }
        ], 'cash')).toBe(6);

        expect(findPaymentOptionId([
            { Payment_Options_id: 7, PaymentOption: { option: 'Cash' } }
        ], 'cash')).toBe(7);
    });

    it('returns null when the requested payment method is unavailable', () => {
        expect(findPaymentOptionId([
            { Payment_Options_id: 1, PaymentOption: [{ option: 'Stripe' }] }
        ], 'cash')).toBeNull();
    });

    it('reads gateway methods and prefers an active option over a disabled duplicate', () => {
        expect(findPaymentOption([
            { Payment_Options_id: 4, methods: [{ option: 'Cash', payment_options_id: 8, enabled: false }] },
            { Payment_Options_id: 5, methods: [{ option: 'Cash', payment_options_id: 9, enabled: true }] }
        ], 'cash')).toMatchObject({ id: 9, enabled: true });
    });

    it('returns a known disabled option so settings can reactivate it', () => {
        expect(findPaymentOption([
            { Payment_Options_id: 4, PaymentOption: [{ option: 'Credit Card' }], Status: false }
        ], 'card')).toMatchObject({ id: 4, enabled: false });
    });

    it('preserves the parent option ID and grouped sibling methods from the gateway response', () => {
        const options = normalizePaymentOptionMethods({
            Payment_Options_id: 42,
            Status: true,
            methods: [
                { option: 'Cash', enabled: false },
                { option: 'Credit Card', enabled: true }
            ]
        });

        expect(findPaymentOption(options, 'cash')).toMatchObject({
            id: 42,
            enabled: false,
            usesGroupedRecord: true,
            targetIndex: 0
        });
        expect(findPaymentOption(options, 'credit card')).toMatchObject({
            id: 42,
            enabled: true,
            usesGroupedRecord: true
        });
    });
});
