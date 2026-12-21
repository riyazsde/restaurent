import {
    getPosOrderId,
    getPosOrderRecord,
    getUndispatchedPosOrderItems
} from './posOrder';

describe('POS order identity and kitchen dispatch helpers', () => {
    test('extracts the canonical order ID from create and conflict responses', () => {
        expect(getPosOrderId({
            success: true,
            data: { POS_Order_id: 86, Kitchen_id: 1 }
        })).toBe(86);
        expect(getPosOrderId({
            status: 409,
            data: { data: { POS_Order_id: 86 } }
        })).toBe(86);
        expect(getPosOrderRecord({
            success: true,
            data: { order: { POS_Order_id: 86, items: [] } }
        })).toEqual({ POS_Order_id: 86, items: [] });
    });

    test('filters dispatched and repeated items before kitchen dispatch', () => {
        const requestedItems = [
            { item_id: 46, item_note: 'No onions' },
            { item_id: 47, item_note: '' },
            { item_id: 47, item_note: 'Extra sauce' }
        ];
        const orderRecord = {
            items: [
                { item_id: 46, item_status: 'In_Kitchen' },
                { item_id: 47, item_status: 'Preparing' }
            ]
        };

        expect(getUndispatchedPosOrderItems(requestedItems, orderRecord))
            .toEqual([{ item_id: 47, item_note: '' }]);
        expect(getUndispatchedPosOrderItems(requestedItems, {
            Order_Status: 'In_Kitchen',
            items: [{ item_id: 46, item_status: 'In_Kitchen' }]
        })).toEqual([
            { item_id: 47, item_note: '' }
        ]);
    });
});
