import { formatInvoiceDate } from './invoiceDate';

describe('formatInvoiceDate', () => {
    it('shows the original instant in local time with an explicit timezone abbreviation', () => {
        const value = '2026-11-16T09:57:55.000Z';
        const date = new Date(value);
        const expected = new Intl.DateTimeFormat(undefined, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            second: '2-digit',
            timeZoneName: 'short'
        }).format(date);

        expect(formatInvoiceDate(value)).toBe(expected);
        expect(formatInvoiceDate(value)).toMatch(/\b(?:GMT|UTC|[A-Z]{2,5})(?:[+-]\d{1,2}(?::?\d{2})?)?$/);
    });

    it.each([
        '2026-11-16T23:59:59.000Z',
        '2026-03-08T06:59:59.000Z',
        '2026-03-08T07:00:00.000Z',
        '2026-11-01T05:59:59.000Z',
        '2026-11-01T06:00:00.000Z'
    ])('formats %s using the runtime local timezone without a manual timestamp shift', (value) => {
        const expected = new Intl.DateTimeFormat(undefined, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            second: '2-digit',
            timeZoneName: 'short'
        }).format(new Date(value));

        expect(formatInvoiceDate(value)).toBe(expected);
    });

    it('leaves invalid timestamps readable and returns null for missing values', () => {
        expect(formatInvoiceDate('not-a-timestamp')).toBe('not-a-timestamp');
        expect(formatInvoiceDate(null)).toBeNull();
    });
});
