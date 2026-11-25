import {
    getReservationDisplayDate,
    getReservationDisplayTime
} from './reservationDisplayUtils';

describe('reservation display date and time', () => {
    it('uses the saved slot time instead of a timezone-shifted date timestamp', () => {
        expect(getReservationDisplayTime(
            '09:00 AM - 10:00 AM',
            '2026-11-17T00:00:00.000Z'
        )).toBe('09:00 AM');
    });

    it('keeps date-only reservations on their selected calendar date', () => {
        const date = getReservationDisplayDate('2026-11-17');

        expect(date.getFullYear()).toBe(2026);
        expect(date.getMonth()).toBe(10);
        expect(date.getDate()).toBe(17);
        expect(getReservationDisplayTime('', '2026-11-17')).toBe('');
    });

    it('supports en-dash slot ranges', () => {
        expect(getReservationDisplayTime('09:00–10:00', '2026-11-17')).toBe('09:00');
    });
});
