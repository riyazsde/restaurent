import { getCashSplitAllocation, validateCashSplitPayments } from './posSplitPayment';

describe('validateCashSplitPayments', () => {
    it('accepts named positive integer shares that exactly equal the order total', () => {
        expect(validateCashSplitPayments([
            { payer: 'Alice', amount: '5000' },
            { payer: 'Bob', amount: '7000' }
        ], 12000)).toBeNull();
    });

    it('rejects invalid names, amounts, counts, and non-exact totals', () => {
        expect(validateCashSplitPayments([{ payer: 'Alice', amount: 12000 }], 12000)).toBe('invalidCount');
        expect(validateCashSplitPayments(Array(101).fill({ payer: 'Payer', amount: 1 }), 101)).toBe('invalidCount');
        expect(validateCashSplitPayments([
            { payer: 'Alice', amount: 1 },
            { payer: 'Bob', amount: 1 }
        ], 2.5)).toBe('invalidTotal');
        expect(validateCashSplitPayments([
            { payer: ' ', amount: 5000 },
            { payer: 'Bob', amount: 7000 }
        ], 12000)).toBe('invalidEntry');
        expect(validateCashSplitPayments([
            { payer: 'Alice', amount: 5000.5 },
            { payer: 'Bob', amount: 6999.5 }
        ], 12000)).toBe('invalidEntry');
        expect(validateCashSplitPayments([
            { payer: 'Alice', amount: 5000 },
            { payer: 'Bob', amount: 6999 }
        ], 12000)).toBe('totalMismatch');
    });

    it('reports the exact underallocation and overage for valid payer entries', () => {
        expect(getCashSplitAllocation([
            { payer: 'QA_A', amount: '2494' },
            { payer: 'QA_B', amount: '2493' }
        ], 4988)).toEqual({
            sharesTotal: 4987,
            validationError: 'totalMismatch',
            shortfall: 1,
            overage: 0
        });

        expect(getCashSplitAllocation([
            { payer: 'QA_A', amount: '2495' },
            { payer: 'QA_B', amount: '2494' }
        ], 4988)).toEqual({
            sharesTotal: 4989,
            validationError: 'totalMismatch',
            shortfall: 0,
            overage: 1
        });
    });

    it('does not present incomplete or invalid shares as a numeric shortfall', () => {
        expect(getCashSplitAllocation([
            { payer: '', amount: '' },
            { payer: '', amount: '' }
        ], 4988)).toEqual({
            sharesTotal: 0,
            validationError: 'invalidEntry',
            shortfall: 0,
            overage: 0
        });
    });
});
