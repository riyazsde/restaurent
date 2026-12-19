export const canonicalReservationTableId = (value) => {
    if (value == null) return '';
    const id = String(value).trim();
    if (!id) return '';
    if (/^\d+$/.test(id)) return id.replace(/^0+(?=\d)/, '');
    return id;
};

export const getReservationTableFloorId = (table) => {
    const details =
        table?.table_id && typeof table.table_id === 'object'
            ? table.table_id
            : table;
    const floorId =
        table?.Floor_id?.Floor_id ??
        table?.Floor_id?._id ??
        table?.Floor_id?.id ??
        table?.Floor_id ??
        table?.floor_id?.Floor_id ??
        table?.floor_id?._id ??
        table?.floor_id?.id ??
        table?.floor_id ??
        table?.Floor?.Floor_id ??
        table?.Floor?._id ??
        table?.Floor?.id ??
        table?.Floor?.floor_id ??
        details?.Floor_id?.Floor_id ??
        details?.Floor_id?._id ??
        details?.Floor_id?.id ??
        details?.Floor_id ??
        details?.floor_id?.Floor_id ??
        details?.floor_id?._id ??
        details?.floor_id?.id ??
        details?.floor_id;

    return floorId == null || String(floorId).trim() === '' ? '' : String(floorId).trim();
};

const getFloorName = (value) => {
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (value && typeof value === 'object') {
        const name =
            value.Floor_Name ||
            value.floor_name ||
            value.Zone_Name ||
            value.zone_name ||
            value.Name ||
            value.name;
        if (typeof name === 'string' && name.trim()) return name.trim();
    }
    return '';
};

export const getReservationTableOptions = (tables, floors, t) => {
    if (!Array.isArray(tables)) return [];

    const seenIds = new Set();
    return tables.reduce((options, table) => {
        if (!table || typeof table !== 'object') return options;

        const details =
            table.table_id && typeof table.table_id === 'object'
                ? table.table_id
                : table;
        const rawId =
            details.Table_id ??
            details.table_id ??
            details.id ??
            details._id ??
            table.Table_id ??
            table.id ??
            table._id;
        const id = canonicalReservationTableId(rawId);
        const tableName =
            details['Table-name'] ||
            details.Table_name ||
            details.Title ||
            details.Name ||
            table['Table-name'] ||
            table.Table_name ||
            table.Title ||
            table.Name;
        const name = typeof tableName === 'string' ? tableName.trim() : '';
        const rawCapacity =
            details['Seating-Persons_Count'] ??
            details.Capacity ??
            details.capacity ??
            table['Seating-Persons_Count'] ??
            table.Capacity ??
            table.capacity;
        const capacity =
            rawCapacity === null || rawCapacity === undefined || typeof rawCapacity === 'boolean' || String(rawCapacity).trim() === ''
                ? NaN
                : Number(rawCapacity);

        if (!id || !name || !Number.isFinite(capacity) || capacity <= 0 || seenIds.has(id)) return options;

        const floorId = getReservationTableFloorId(table);
        const floorName =
            getFloorName(table.Floor) ||
            getFloorName(table.floor) ||
            getFloorName(table.Floor_id) ||
            getFloorName(table.floor_id) ||
            getFloorName(table.Floor_Name) ||
            getFloorName(table.floor_name) ||
            getFloorName(table.Zone) ||
            getFloorName(table.zone) ||
            getFloorName(table.Zone_Name) ||
            getFloorName(table.zone_name) ||
            (floorId && Array.isArray(floors)
                ? getFloorName(floors.find((floor) => {
                    const candidateId = floor?.Floor_id ?? floor?._id ?? floor?.id ?? floor?.floor_id;
                    return candidateId != null && String(candidateId).trim() === floorId;
                }))
                : '') ||
            (floorId ? t('form.floorFallback', { id: floorId }) : '');

        if (!floorName) return options;

        seenIds.add(id);
        const numericId = Number(id);
        options.push({
            id,
            table,
            tableId: /^\d+$/.test(id) && Number.isSafeInteger(numericId) ? numericId : rawId,
            floorId,
            tableName: name,
            capacity,
            floorName,
            label: t('form.tableOption', {
                floor: floorName,
                table: name,
                id,
                seats: t('form.seats'),
                capacity
            })
        });
        return options;
    }, []);
};
