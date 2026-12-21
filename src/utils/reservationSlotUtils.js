const getDateKey = (value) => {
    if (!value) return '';
    const date = String(value).trim();
    const isoDate = date.match(/^(\d{4}-\d{2}-\d{2})/);
    if (isoDate) return isoDate[1];

    const dayFirstDate = date.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (!dayFirstDate) return '';
    return `${dayFirstDate[3]}-${dayFirstDate[2].padStart(2, '0')}-${dayFirstDate[1].padStart(2, '0')}`;
};

export const getAvailableReservationSlotOptions = (
    tableSlots = [],
    globalSlots = [],
    selectedTableIds = [],
    selectedDate = ''
) => {
    const selectedDateKey = getDateKey(selectedDate);
    const isAvailableForDate = (slot) => {
        if (slot.isFull || slot.available === false || slot.is_available === false) return false;
        const slotDateKey = getDateKey(slot.date);
        return !selectedDateKey || !slotDateKey || slotDateKey === selectedDateKey;
    };
    const availableTableSlots = tableSlots.filter((slot) => (
        selectedTableIds.some((tableId) => String(tableId) === String(slot.table_id))
        && isAvailableForDate(slot)
    ));
    if (selectedTableIds.length > 0) {
        const selectedTableIdSet = new Set(selectedTableIds.map(String));
        const slotsByDateAndTime = new Map();
        availableTableSlots.forEach((slot) => {
            const key = `${getDateKey(slot.date)}|${String(slot.slots_time || '').trim().toLowerCase()}`;
            const tableIds = slotsByDateAndTime.get(key) || new Set();
            tableIds.add(String(slot.table_id));
            slotsByDateAndTime.set(key, tableIds);
        });

        const uniqueOptions = new Map();
        availableTableSlots.forEach((slot) => {
            const key = `${getDateKey(slot.date)}|${String(slot.slots_time || '').trim().toLowerCase()}`;
            const availableTableIds = slotsByDateAndTime.get(key);
            if (
                availableTableIds?.size === selectedTableIdSet.size
                && [...selectedTableIdSet].every((tableId) => availableTableIds.has(tableId))
                && !uniqueOptions.has(key)
            ) {
                uniqueOptions.set(key, slot);
            }
        });
        return Array.from(uniqueOptions.values());
    }

    return globalSlots.filter((slot) => (
        (slot.isPersisted || slot.isCustom || slot.isGenerated)
        && isAvailableForDate(slot)
    ));
};

export const extractGeneratedReservationSlots = (generatedSlotDays, selectedDate) => {
    if (!Array.isArray(generatedSlotDays)) return [];

    const selectedDateKey = getDateKey(selectedDate);
    return generatedSlotDays.flatMap((day) => {
        if (typeof day === 'string') return [{ time: day }];
        if (!day || typeof day !== 'object') return [];
        const dayDateKey = getDateKey(day.date);
        if (selectedDateKey && dayDateKey && selectedDateKey !== dayDateKey) return [];

        const groupedSlots = day.grouped_slots
            || (!Array.isArray(day.slots) && day.slots && typeof day.slots === 'object'
                ? day.slots
                : null);
        if (groupedSlots && typeof groupedSlots === 'object' && !Array.isArray(groupedSlots)) {
            const groupedEntries = Object.entries(groupedSlots)
                .filter(([, groupSlots]) => Array.isArray(groupSlots) && groupSlots.length > 0);
            if (groupedEntries.length > 0) {
                return groupedEntries.flatMap(([period, groupSlots]) =>
                    groupSlots.map((slot) => typeof slot === 'string'
                        ? { time: slot, period, day: day.day, date: day.date }
                        : {
                            ...slot,
                            period: slot?.period || period,
                            day: slot?.day || day.day,
                            date: slot?.date || day.date
                        })
                );
            }
        }

        const periodSlots = ['morning', 'noon', 'lunch', 'evening', 'dinner']
            .filter((period) => Array.isArray(day[period]) && day[period].length > 0)
            .flatMap((period) => day[period].map((slot) => typeof slot === 'string'
                ? { time: slot, period, day: day.day, date: day.date }
                : {
                    ...slot,
                    period: slot?.period || period,
                    day: slot?.day || day.day,
                    date: slot?.date || day.date
                }));
        if (periodSlots.length > 0) return periodSlots;

        if (Array.isArray(day.slots)) {
            return day.slots.map((slot) => ({
                ...slot,
                day: slot?.day || day.day,
                date: slot?.date || day.date
            }));
        }
        return day.from || day.start_time || day.time || day.slots_time ? [day] : [];
    });
};
