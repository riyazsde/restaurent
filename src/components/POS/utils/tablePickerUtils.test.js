import { filterPosTableGroups, getPosTableGroups } from './tablePickerUtils';

const translate = (key, values = {}) => {
    if (key === 'tableSeats') return `${values.count} seats`;
    if (key === 'floorFallback') return `Floor ${values.id}`;
    if (key === 'unassignedFloor') return 'No floor assigned';
    return key;
};

describe('POS table picker options', () => {
    it('groups tables by floor and includes distinguishing ID and capacity in labels', () => {
        const groups = getPosTableGroups([
            {
                table_id: { Table_id: 7, 'Table-name': 'Table 1', Capacity: 2 },
                floor_id: { Floor_id: 1 }
            },
            {
                table_id: { Table_id: 8, 'Table-name': 'Table 1', Capacity: 4 },
                floor_id: { Floor_id: 1 }
            },
            {
                table_id: { Table_id: 9, 'Table-name': 'Table 1', Capacity: 4 },
                floor_id: { Floor_id: 2 }
            }
        ], [
            { Floor_id: 1, Floor_Name: 'Main Floor' },
            { Floor_id: 2, Floor_Name: 'Patio' }
        ], translate);

        expect(groups.map((group) => group.floorName)).toEqual(['Main Floor', 'Patio']);
        expect(groups[0].options.map((option) => option.label)).toEqual([
            'Table 1 · #7 · 2 seats',
            'Table 1 · #8 · 4 seats'
        ]);
        expect(groups[1].options[0].label).toBe('Table 1 · #9 · 4 seats');
    });

    it('searches by table ID, table label, and floor name', () => {
        const groups = getPosTableGroups([
            { Table_id: 10, 'Table-name': 'Window Table', Floor_Name: 'Patio', Capacity: 2 },
            { Table_id: 12, 'Table-name': 'Center Table', Floor_Name: 'Main Floor', Capacity: 4 }
        ], [], translate);

        expect(filterPosTableGroups(groups, '10').flatMap((group) => group.options).map((option) => option.label))
            .toEqual(['Window Table · #10 · 2 seats']);
        expect(filterPosTableGroups(groups, 'patio').map((group) => group.floorName))
            .toEqual(['Patio']);
    });
});
