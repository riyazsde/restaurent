import {
    extractGeneratedReservationSlots,
    getAvailableReservationSlotOptions
} from './reservationSlotUtils';

describe('extractGeneratedReservationSlots', () => {
    it('flattens grouped availability for the selected date and keeps its category', () => {
        const slots = extractGeneratedReservationSlots([
            {
                date: '2026-12-19T00:00:00.000Z',
                day: 'Saturday',
                grouped_slots: {
                    dinner: [{ from: '7:00 PM', to: '8:30 PM', slots_time: '7:00 PM - 8:30 PM' }]
                }
            },
            {
                date: '2026-12-20',
                day: 'Sunday',
                grouped_slots: {
                    dinner: [{ from: '7:00 PM', to: '8:30 PM' }]
                }
            }
        ], '2026-12-19');

        expect(slots).toEqual([
            {
                from: '7:00 PM',
                to: '8:30 PM',
                slots_time: '7:00 PM - 8:30 PM',
                period: 'dinner',
                day: 'Saturday',
                date: '2026-12-19T00:00:00.000Z'
            }
        ]);
    });

    describe('getAvailableReservationSlotOptions', () => {
        it('does not use global slots when selected-table availability is missing', () => {
            const globalSlot = {
                slot_id: 'global-dinner',
                slots_time: '7:00 PM - 8:30 PM',
                isGenerated: true,
                date: '2026-12-19'
            };

            expect(getAvailableReservationSlotOptions(
                [],
                [globalSlot, { ...globalSlot, slot_id: 'full', isFull: true }],
                ['602'],
                '2026-12-19'
            )).toEqual([]);
        });

        it('prefers available table slots when present', () => {
            const tableSlot = { slot_id: 'table-dinner', table_id: '602', isTableSpecific: true };
            const globalSlot = { slot_id: 'global-dinner', isGenerated: true };

            expect(getAvailableReservationSlotOptions(
                [tableSlot],
                [globalSlot],
                ['602']
            )).toEqual([tableSlot]);
        });

        it('offers one time only when it is available for every selected table', () => {
            const slots = [
                { slot_id: 't1-morning', table_id: '101', date: '2026-12-22', slots_time: '09:00 AM - 10:00 AM' },
                { slot_id: 't2-morning', table_id: '102', date: '2026-12-22', slots_time: '09:00 AM - 10:00 AM' },
                { slot_id: 't1-lunch', table_id: '101', date: '2026-12-22', slots_time: '12:00 PM - 01:00 PM' }
            ];

            expect(getAvailableReservationSlotOptions(slots, [], ['101', '102'], '2026-12-22')).toEqual([
                slots[0]
            ]);
        });
    });

    it('supports generated day groups that return a flat slots array', () => {
        expect(extractGeneratedReservationSlots([
            { date: '19-12-2026', slots: [{ from: '7:00 PM' }] }
        ], '2026-12-19')).toEqual([
            { from: '7:00 PM', day: undefined, date: '19-12-2026' }
        ]);
    });

    it('supports flat global availability records and time strings', () => {
        expect(extractGeneratedReservationSlots([
            {
                id: 8,
                date: '2026-12-19',
                from: '7:00 PM',
                to: '8:30 PM',
                slots_time: '7:00 PM - 8:30 PM'
            },
            '8:30 PM - 10:00 PM'
        ], '2026-12-19')).toEqual([
            {
                id: 8,
                date: '2026-12-19',
                from: '7:00 PM',
                to: '8:30 PM',
                slots_time: '7:00 PM - 8:30 PM'
            },
            { time: '8:30 PM - 10:00 PM' }
        ]);
    });

    it('flattens globally grouped slots even when they are not table-scoped', () => {
        expect(extractGeneratedReservationSlots([
            {
                date: '2026-12-19',
                slots: {
                    dinner: [{ from: '7:00 PM', to: '8:30 PM' }]
                }
            }
        ], '2026-12-19')).toEqual([
            {
                from: '7:00 PM',
                to: '8:30 PM',
                period: 'dinner',
                day: undefined,
                date: '2026-12-19'
            }
        ]);
    });
});
