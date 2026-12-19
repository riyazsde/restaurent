const getDateKey = (value) => {
    if (!value) return '';
    const date = String(value).trim();
    const isoDate = date.match(/^(\d{4}-\d{2}-\d{2})/);
    if (isoDate) return isoDate[1];

    const dayFirstDate = date.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (!dayFirstDate) return '';
    return `${dayFirstDate[3]}-${dayFirstDate[2].padStart(2, '0')}-${dayFirstDate[1].padStart(2, '0')}`;
};

export const extractGeneratedReservationSlots = (generatedSlotDays, selectedDate) => {
    if (!Array.isArray(generatedSlotDays)) return [];

    const selectedDateKey = getDateKey(selectedDate);
    return generatedSlotDays.flatMap((day) => {
        if (!day || typeof day !== 'object') return [];
        const dayDateKey = getDateKey(day.date);
        if (selectedDateKey && dayDateKey && selectedDateKey !== dayDateKey) return [];

        const groupedSlots = day.grouped_slots;
        if (groupedSlots && typeof groupedSlots === 'object' && !Array.isArray(groupedSlots)) {
            const groupedEntries = Object.entries(groupedSlots)
                .filter(([, groupSlots]) => Array.isArray(groupSlots) && groupSlots.length > 0);
            if (groupedEntries.length > 0) {
                return groupedEntries.flatMap(([period, groupSlots]) =>
                    groupSlots.map((slot) => ({
                        ...slot,
                        period: slot?.period || period,
                        day: slot?.day || day.day,
                        date: slot?.date || day.date
                    }))
                );
            }
        }

        return Array.isArray(day.slots)
            ? day.slots.map((slot) => ({
                ...slot,
                day: slot?.day || day.day,
                date: slot?.date || day.date
            }))
            : [];
    });
};
