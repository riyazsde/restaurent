export const getReservationDisplayDate = (value) => {
    if (!value) return null;

    const datePart = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (datePart) {
        return new Date(
            Number(datePart[1]),
            Number(datePart[2]) - 1,
            Number(datePart[3])
        );
    }

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
};

export const getReservationDisplayTime = (slotsTime, dateTime) => {
    const selectedSlotTime = String(slotsTime || '').trim();
    if (selectedSlotTime) {
        return selectedSlotTime.split(/\s*(?:-|–|—|\bto\b)\s*/i)[0].trim();
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(String(dateTime || '').trim())) return '';

    const date = getReservationDisplayDate(dateTime);
    return date
        ? date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
        : '';
};

