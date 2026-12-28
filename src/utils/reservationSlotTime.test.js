import { formatUtcSlotTimeRange } from './reservationSlotTime';

describe('formatUtcSlotTimeRange', () => {
    it('formats UTC slot times for the requested browser timezone', () => {
        expect(formatUtcSlotTimeRange(
            '2026-12-29',
            '09:00 AM - 10:00 AM',
            'Asia/Kolkata'
        )).toBe('02:30 PM - 03:30 PM');

        expect(formatUtcSlotTimeRange(
            '2026-12-29',
            '09:00 AM - 10:00 AM',
            'Africa/Lagos'
        )).toBe('10:00 AM - 11:00 AM');
    });

    it('keeps overnight slot duration when its end time crosses midnight UTC', () => {
        expect(formatUtcSlotTimeRange(
            '2026-12-29',
            '11:00 PM - 12:00 AM',
            'UTC'
        )).toBe('11:00 PM - 12:00 AM');
    });

    it('leaves unparseable slot ranges unchanged', () => {
        expect(formatUtcSlotTimeRange('2026-12-29', 'Unavailable')).toBe('Unavailable');
    });
});
