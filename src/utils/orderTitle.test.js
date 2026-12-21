import { getOrderTitle } from './orderTitle';

describe('getOrderTitle', () => {
    it.each([
        [{ Dining_Option: 'Dine in', Table: { 'Table-name': 'Table 3' }, Table_id: 56 }, 'Dine in / Table 3'],
        [{ Dining_Option: 'Dine in', Table: { table_name: ' Table 4 ' } }, 'Dine in / Table 4'],
        [{ Dining_Option: 'Dine in', Table: { name: 'Table 5' }, Table_id: 56 }, 'Dine in / Table 5'],
        [{ Dining_Option: 'Dine in', Table_id: 56 }, 'Dine in'],
        [{ Dining_Option: 'Take Away', Table_id: 56 }, 'Take Away'],
        [{}, 'Dine in']
    ])('formats %j as %s', (order, expected) => {
        expect(getOrderTitle(order)).toBe(expected);
    });
});
