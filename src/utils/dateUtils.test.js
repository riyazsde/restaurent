import {
    formatDateOnly,
    formatDateTime,
    formatTimestampDate
} from './dateUtils';

describe('formatDateOnly', () => {
    it('formats the calendar date from an ISO date without local timezone shifts', () => {
        expect(formatDateOnly('1990-02-15')).toBe('15/02/1990');
        expect(formatDateOnly('1990-02-15T00:00:00.000Z')).toBe('15/02/1990');
    });

    it('handles leap days and rejects invalid date-only values', () => {
        expect(formatDateOnly('2024-02-29')).toBe('29/02/2024');
        expect(formatDateOnly('2023-02-29')).toBe('N/A');
        expect(formatDateOnly('')).toBe('N/A');
    });

    it('formats date-only values with French ordering without timezone shifts', () => {
        expect(formatDateOnly('1990-02-15', 'fr-FR')).toBe('15/02/1990');
        expect(formatDateTime('2026-11-16', 'fr-FR', 'America/Los_Angeles')).toBe('16/11/2026');
    });

    it('formats timestamps in French 24-hour time and the requested timezone', () => {
        expect(formatDateTime('2026-11-16T00:00:00.000Z', 'fr-FR', 'UTC')).toBe(
            '16/11/2026 00:00:00 UTC'
        );
        expect(formatDateTime('2026-11-16T00:00:00.000Z', 'fr-FR', 'America/Los_Angeles'))
            .toMatch(/^15\/11\/2026 16:00:00 /);
    });

    it('does not guess ambiguous date strings and preserves invalid timestamp text', () => {
        expect(formatDateTime('03/04/2026', 'fr-FR')).toBe('03/04/2026');
        expect(formatDateTime('not-a-timestamp', 'fr-FR')).toBe('not-a-timestamp');
        expect(formatDateTime(null, 'fr-FR')).toBeNull();
    });

    it('formats timestamp dates by locale but keeps date-only customer fields calendar-stable', () => {
        expect(formatTimestampDate('2026-11-16T00:30:00.000Z', 'fr-FR', 'UTC')).toBe('16/11/2026');
        expect(formatTimestampDate('2026-11-16T00:30:00.000Z', 'en-US', 'UTC')).toBe('11/16/2026');
    });
});
