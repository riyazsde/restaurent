const parseSlotTime = (value) => {
    const match = String(value || '').trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
    if (!match) return null;

    let hours = Number(match[1]);
    const minutes = Number(match[2]);
    if (minutes > 59 || hours > 23) return null;

    if (match[3]) {
        if (hours < 1 || hours > 12) return null;
        hours %= 12;
        if (match[3].toUpperCase() === 'PM') hours += 12;
    }

    return { hours, minutes };
};

const formatLocalTime = (date, timeZone) => new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    ...(timeZone ? { timeZone } : {})
}).format(date);

export const getBrowserTimeZone = () =>
    Intl.DateTimeFormat().resolvedOptions().timeZone || 'local time';

export const formatUtcSlotTimeRange = (dateValue, rangeValue, timeZone) => {
    const dateMatch = String(dateValue || '').trim().match(/^(\d{4}-\d{2}-\d{2})/);
    const range = String(rangeValue || '').trim();
    const times = range.split(/\s*(?:-|–|—|\bto\b)\s*/i);
    if (!dateMatch || times.length !== 2) return rangeValue || '';

    const startTime = parseSlotTime(times[0]);
    const endTime = parseSlotTime(times[1]);
    if (!startTime || !endTime) return rangeValue || '';

    const datePrefix = dateMatch[1];
    const startDate = new Date(
        `${datePrefix}T${String(startTime.hours).padStart(2, '0')}:${String(startTime.minutes).padStart(2, '0')}:00.000Z`
    );
    const endDate = new Date(
        `${datePrefix}T${String(endTime.hours).padStart(2, '0')}:${String(endTime.minutes).padStart(2, '0')}:00.000Z`
    );
    if (endDate <= startDate) endDate.setUTCDate(endDate.getUTCDate() + 1);

    return `${formatLocalTime(startDate, timeZone)} - ${formatLocalTime(endDate, timeZone)}`;
};
