export const formatDateOnly = (value, locale = 'en-GB') => {
    if (!value) return 'N/A';

    const datePart = String(value).slice(0, 10);
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
    if (!match) return 'N/A';

    const [, year, month, day] = match;
    const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));

    if (
        date.getUTCFullYear() !== Number(year) ||
        date.getUTCMonth() !== Number(month) - 1 ||
        date.getUTCDate() !== Number(day)
    ) {
        return 'N/A';
    }

    return new Intl.DateTimeFormat(locale, {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        timeZone: 'UTC'
    }).format(date);
};

const isValidDateOnly = (year, month, day) => {
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year
        && date.getUTCMonth() === month - 1
        && date.getUTCDate() === day;
};

const parseDateOnly = (value) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
    if (!match) return null;

    const [, yearText, monthText, dayText] = match;
    const year = Number(yearText);
    const month = Number(monthText);
    const day = Number(dayText);
    return isValidDateOnly(year, month, day) ? { year, month, day } : null;
};

const isIsoTimestamp = (value) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})[T ]\d{2}:\d{2}/.exec(String(value));
    return Boolean(match) && isValidDateOnly(
        Number(match[1]),
        Number(match[2]),
        Number(match[3])
    );
};

export const formatTimestampDate = (value, locale = 'en-GB', timeZone) => {
    if (value === undefined || value === null || value === '') return 'N/A';

    const dateOnly = parseDateOnly(value);
    if (dateOnly) return formatDateOnly(value, locale);
    if (!(value instanceof Date) && !isIsoTimestamp(value)) return String(value);

    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);

    return new Intl.DateTimeFormat(locale, {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        ...(timeZone ? { timeZone } : {})
    }).format(date);
};

export const formatDateTime = (value, locale = 'en-GB', timeZone) => {
    if (value === undefined || value === null || value === '') return null;

    const dateOnly = parseDateOnly(value);
    if (dateOnly) return formatDateOnly(value, locale);
    if (!(value instanceof Date) && !isIsoTimestamp(value)) return String(value);

    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);

    return new Intl.DateTimeFormat(locale, {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
        timeZoneName: 'short',
        ...(timeZone ? { timeZone } : {})
    }).format(date);
};
