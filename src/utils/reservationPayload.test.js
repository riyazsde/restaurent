import {
    buildReservationCreatePayload,
    toReservationDateTimeISO
} from './reservationPayload';

describe('toReservationDateTimeISO', () => {
    it('combines a selected date and slot start into the API UTC timestamp', () => {
        expect(toReservationDateTimeISO('2026-12-25', '19:00'))
            .toBe('2026-12-25T19:00:00.000Z');
        expect(toReservationDateTimeISO('2026-02-30', '19:00')).toBeNull();
        expect(toReservationDateTimeISO('2026-12-25', '7:00 PM')).toBeNull();
    });
});

describe('buildReservationCreatePayload', () => {
    it('matches the restaurant reservation create API payload', () => {
        expect(buildReservationCreatePayload({
            reservationsOnline: false,
            customerId: 123,
            slot: 'Dinner',
            slotsTime: '7:00 PM - 8:30 PM',
            title: 'Table Booking for Ayesha',
            floor: 1,
            capacity: 4,
            peopleCount: 3,
            paymentStatus: 'UnPaid',
            tableId: 5,
            dateTime: '2026-12-25T19:00:00.000Z',
            notes: 'Window seat'
        })).toEqual({
            Reservations_online: false,
            Customer_id: 123,
            slots: 'Dinner',
            slots_time: '7:00 PM - 8:30 PM',
            title: 'Table Booking for Ayesha',
            Floor: 1,
            Capacity_count: 4,
            people_count: 3,
            PaymentStatus: 'UnPaid',
            Table_id: 5,
            Date_time: '2026-12-25T19:00:00.000Z',
            Notes: 'Window seat',
            Status: true
        });
    });

    it('adds a second table only when one is selected', () => {
        const payload = buildReservationCreatePayload({
            reservationsOnline: false,
            customerId: 123,
            slot: 'Dinner',
            slotsTime: '7:00 PM - 8:30 PM',
            title: 'Table Booking',
            floor: 1,
            capacity: 4,
            peopleCount: 3,
            paymentStatus: 'UnPaid',
            tableId: 5,
            dateTime: '2026-12-25T19:00:00.000Z',
            notes: '',
            additionalTableId: 6
        });

        expect(payload.Addone_Table_id).toBe(6);
    });
});
