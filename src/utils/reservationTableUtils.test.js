import { getReservationTableFloorId, getReservationTableOptions } from './reservationTableUtils';

const t = (key, values = {}) => {
    if (key === 'form.floorFallback') return `Floor ${values.id}`;
    if (key === 'form.seats') return 'Seats';
    if (key === 'form.tableOption') {
        return `${values.floor} — ${values.table} (#${values.id}) (${values.seats}: ${values.capacity})`;
    }
    return key;
};

describe('getReservationTableOptions', () => {
    it('filters malformed rows and duplicate canonical IDs', () => {
        const options = getReservationTableOptions([
            { Table_id: 1, 'Table-name': 'Table 1', Floor_id: 3, Capacity: 4 },
            { Table_id: 1, 'Table-name': 'Duplicate', Floor_id: 3, Capacity: 6 },
            { Table_id: 2, 'Table-name': ' ', Floor_id: 3, Capacity: 4 },
            { Table_id: 3, 'Table-name': 'Table 3', Floor_id: 3, Capacity: '' },
            { 'Table-name': 'Table 4', Floor_id: 3, Capacity: 4 },
            { Table_id: 5, 'Table-name': 'Table 5', Capacity: 4 }
        ], [{ Floor_id: 3, Floor_Name: 'Terrace' }], t);

        expect(options).toHaveLength(1);
        expect(options[0].id).toBe('1');
        expect(options[0].label).toBe('Terrace — Table 1 (#1) (Seats: 4)');
    });

    it('keeps same-named tables distinguishable by floor and canonical ID', () => {
        const options = getReservationTableOptions([
            { Table_id: '09', Table_name: 'Table 09', floor_id: { Floor_id: 1 }, capacity: 2 },
            { Table_id: 10, Table_name: 'Table 09', floor_id: { Floor_id: 2 }, capacity: 4 }
        ], [
            { Floor_id: 1, Floor_Name: 'Main Floor' },
            { Floor_id: 2, Floor_Name: 'Patio' }
        ], t);

        expect(options.map((option) => option.label)).toEqual([
            'Main Floor — Table 09 (#9) (Seats: 2)',
            'Patio — Table 09 (#10) (Seats: 4)'
        ]);
    });

    it('uses one canonical option for numeric IDs with leading zeroes', () => {
        const options = getReservationTableOptions([
            { Table_id: '09', Table_name: 'Table 09', Floor_id: 1, Capacity: 2 },
            { Table_id: 9, Table_name: 'Table 9', Floor_id: 1, Capacity: 2 }
        ], [{ Floor_id: 1, Floor_Name: 'Main Floor' }], t);

        expect(options).toHaveLength(1);
        expect(options[0].id).toBe('9');
        expect(options[0].tableId).toBe(9);
    });

    it('reads floor and table details from nested mapped-table rows', () => {
        const mappedTable = {
            table_id: {
                Table_id: 21,
                'Table-name': 'Table 21',
                Floor_id: { Floor_id: 2, Floor_Name: 'Floor 02' },
                'Seating-Persons_Count': 4
            }
        };

        expect(getReservationTableFloorId(mappedTable)).toBe('2');
        const options = getReservationTableOptions([mappedTable], [
            { Floor_id: 2, Floor_Name: 'Floor 02' }
        ], t);
        expect(options).toHaveLength(1);
        expect(options[0].id).toBe('21');
        expect(options[0].tableId).toBe(21);
    });
});
