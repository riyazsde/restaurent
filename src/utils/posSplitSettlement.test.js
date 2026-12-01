import {
    buildSplitSettlementPayload,
    hasSplitSettlement,
    isSplitSettlementPaid,
    validateSplitSettlement
} from './posSplitSettlement';

const defaultPayers = [
    { payer: 'Alice', payment_method: 'Cash', amount: '2500' },
    { payer: 'Bob', payment_method: 'Cash', amount: '2488' }
];

describe('split settlement requests', () => {
    it('validates and builds equal and exact custom-amount requests', () => {
        expect(validateSplitSettlement({
            mode: 'equal',
            payers: defaultPayers,
            orderTotal: 4988
        })).toBeNull();
        expect(buildSplitSettlementPayload({
            mode: 'equal',
            payers: defaultPayers,
            idempotencyKey: 'equal-v1'
        })).toEqual({
            mode: 'equal',
            idempotency_key: 'equal-v1',
            payers: [
                { payer: 'Alice', payment_method: 'Cash' },
                { payer: 'Bob', payment_method: 'Cash' }
            ]
        });

        expect(validateSplitSettlement({
            mode: 'custom',
            payers: defaultPayers,
            orderTotal: 4988
        })).toBeNull();
        expect(validateSplitSettlement({
            mode: 'custom',
            payers: [{ ...defaultPayers[0], amount: 2501 }, defaultPayers[1]],
            orderTotal: 4988
        })).toBe('totalMismatch');
    });

    it('rejects non-cash split payers and requires every ordered quantity to be allocated once', () => {
        const payers = [
            { payer: 'Alice', payment_method: 'Cash', allocations: { 0: '1' } },
            { payer: 'Bob', payment_method: 'Mobile_Money', allocations: { 1: '2' } }
        ];
        const orderItems = [{ item_Quentry: 1 }, { item_Quentry: 2 }];

        expect(validateSplitSettlement({
            mode: 'items',
            payers,
            orderTotal: 4988,
            orderItems
        })).toBe('invalidPayer');
        const cashPayers = [
            payers[0],
            { ...payers[1], payment_method: 'Cash' }
        ];
        expect(validateSplitSettlement({
            mode: 'items',
            payers: cashPayers,
            orderTotal: 4988,
            orderItems
        })).toBeNull();
        expect(buildSplitSettlementPayload({
            mode: 'items',
            payers: cashPayers,
            idempotencyKey: 'items-v1'
        })).toEqual({
            mode: 'items',
            idempotency_key: 'items-v1',
            payers: [
                { payer: 'Alice', payment_method: 'Cash', items: [{ line_index: 0, quantity: 1 }] },
                { payer: 'Bob', payment_method: 'Cash', items: [{ line_index: 1, quantity: 2 }] }
            ]
        });
        expect(validateSplitSettlement({
            mode: 'items',
            payers: [{ ...cashPayers[0], allocations: { 0: 2 } }, cashPayers[1]],
            orderTotal: 4988,
            orderItems
        })).toBe('invalidAllocation');
        expect(validateSplitSettlement({
            mode: 'items',
            payers: [{ ...cashPayers[0], allocations: { 0: 1, 2: 1 } }, cashPayers[1]],
            orderTotal: 4988,
            orderItems
        })).toBe('invalidAllocation');
    });

    it('only considers the order settled when every share is paid', () => {
        expect(isSplitSettlementPaid({
            payment_status: 'Success',
            payments: [{ payment_status: 'Paid' }, { payment_status: 'Paid' }]
        })).toBe(true);
        expect(isSplitSettlementPaid({
            payment_status: 'Pending',
            payments: [{ payment_status: 'Paid' }, { payment_status: 'Pending' }]
        })).toBe(false);
    });

    it('does not treat an empty payments list as an active split settlement', () => {
        expect(hasSplitSettlement({ payments: [] })).toBe(false);
        expect(hasSplitSettlement({})).toBe(false);
        expect(hasSplitSettlement({ payments: [{ payer: 'Alice', payment_method: 'Cash' }] })).toBe(true);
    });
});
