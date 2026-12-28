import {
    filterPosTableGroups,
    getPosTableGroups,
    getPosTableFloorId,
    getPosTablesForOrder,
    includeUnmappedStoreTables
} from './tablePickerUtils';

const translate = (key, values = {}) => {
    if (key === 'tableSeats') return `${values.count} seats`;
    if (key === 'floorFallback') return `Floor ${values.id}`;
    if (key === 'unassignedFloor') return 'No floor assigned';
    if (key === 'tableNameUnavailable') return 'Unnamed table';
    return key;
};

describe('POS table picker options', () => {
    it('prefers available tables but falls back to existing tables when none are marked available', () => {
        const occupiedTable = {
            table_id: { Table_id: 7, 'Table-name': 'Table 7', status: 'Occupied' }
        };
        const availableTable = {
            table_id: { Table_id: 8, 'Table-name': 'Table 8', status: 'Available' }
        };

        expect(getPosTablesForOrder([occupiedTable])).toEqual([occupiedTable]);
        expect(getPosTablesForOrder([occupiedTable, availableTable])).toEqual([availableTable]);
        expect(getPosTablesForOrder([])).toEqual([]);
    });

    it('resolves a mapped table floor ID', () => {
        expect(getPosTableFloorId({
            table_id: { Table_id: 7 },
            floor_id: { Floor_id: 1 }
        })).toBe(1);
    });

    it('resolves floor ID and name from nested mapping and table objects', () => {
        const groups = getPosTableGroups([{
            table_id: {
                Table_id: 7,
                'Table-name': 'Table 7',
                Seating_Persons_Count: 2,
                Floor_id: { Floor_id: 67, Floor_Name: 'Floor 01' }
            },
            floor_id: { Floor_id: 67, Floor_Name: 'Floor 01' }
        }], [], translate);

        expect(groups).toHaveLength(1);
        expect(groups[0].floorName).toBe('Floor 01');
        expect(groups[0].options[0].label).toBe('Table 7');
    });

    it('includes authenticated tables missing from mappings under their assigned floor', () => {
        const mappedTable = {
            table_id: { Table_id: 7, 'Table-name': 'Table 01', Status: true },
            floor_id: { Floor_id: 1 }
        };
        const storeFloorTwoTable = {
            Table_id: 8,
            'Table-name': 'Table 02',
            Capacity: 4,
            Status: true,
            Floor_id: 2
        };
        const combined = includeUnmappedStoreTables([mappedTable], [
            { Table_id: 7, 'Table-name': 'Table 01', Status: true, Floor_id: 1 },
            storeFloorTwoTable
        ]);
        const groups = getPosTableGroups(combined, [
            { Floor_id: 1, Floor_Name: 'Floor 01' },
            { Floor_id: 2, Floor_Name: 'Floor 02' }
        ], translate);

        expect(combined).toHaveLength(2);
        expect(groups.map((group) => group.floorName)).toEqual(['Floor 01', 'Floor 02']);
        expect(groups[1].options[0].label).toBe('Table 02 · 4 seats');
    });

    it('groups tables by floor and uses table names and capacity without exposing IDs as names', () => {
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
            'Table 1 · 2 seats',
            'Table 1 · 4 seats'
        ]);
        expect(groups[1].options[0].label).toBe('Table 1 · 4 seats');
    });

    it('searches by table ID, table label, and floor name without including the ID in the label', () => {
        const groups = getPosTableGroups([
            { Table_id: 10, 'Table-name': 'Window Table', Floor_Name: 'Patio', Capacity: 2 },
            { Table_id: 12, 'Table-name': 'Center Table', Floor_Name: 'Main Floor', Capacity: 4 }
        ], [], translate);

        expect(filterPosTableGroups(groups, '10').flatMap((group) => group.options).map((option) => option.label))
            .toEqual(['Window Table · 2 seats']);
        expect(filterPosTableGroups(groups, 'patio').map((group) => group.floorName))
            .toEqual(['Patio']);
    });

    it('does not treat a generic global id as a table ID or display label', () => {
        const groups = getPosTableGroups([{ id: 56 }], [], translate);

        expect(groups[0].options[0].label).toBe('Unnamed table');
        expect(groups[0].options[0].key).toBe('table-0');
    });
});
