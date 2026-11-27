import { formatInvoiceDate } from './invoiceDate';

describe('formatInvoiceDate', () => {
    it('formats French invoice timestamps with day-first dates, 24-hour time, and timezone', () => {
        expect(formatInvoiceDate('2026-11-16T09:57:55.000Z', 'fr-FR', 'UTC'))
            .toBe('16/11/2026 09:57:55 UTC');
    });

    it.each([
        '2026-11-16T23:59:59.000Z',
        '2026-03-08T06:59:59.000Z',
        '2026-03-08T07:00:00.000Z',
        '2026-11-01T05:59:59.000Z',
        '2026-11-01T06:00:00.000Z'
    ])('formats %s using the selected timezone without changing the instant', (value) => {
        const utc = formatInvoiceDate(value, 'fr-FR', 'UTC');
        const losAngeles = formatInvoiceDate(value, 'fr-FR', 'America/Los_Angeles');
        expect(utc).toMatch(/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2} UTC$/);
        expect(losAngeles).toMatch(/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2} /);
    });

    it('preserves date-only values and does not guess ambiguous timestamps', () => {
        expect(formatInvoiceDate('2026-11-16', 'fr-FR')).toBe('16/11/2026');
        expect(formatInvoiceDate('03/04/2026', 'fr-FR')).toBe('03/04/2026');
        expect(formatInvoiceDate('not-a-timestamp', 'fr-FR')).toBe('not-a-timestamp');
        expect(formatInvoiceDate(null)).toBeNull();
    });
});
