import { extractGeneratedReservationSlots } from './reservationSlotUtils';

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

    it('supports generated day groups that return a flat slots array', () => {
        expect(extractGeneratedReservationSlots([
            { date: '19-12-2026', slots: [{ from: '7:00 PM' }] }
        ], '2026-12-19')).toEqual([
            { from: '7:00 PM', day: undefined, date: '19-12-2026' }
        ]);
    });
});
