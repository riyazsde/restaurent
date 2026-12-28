const getTableDetails = (table) =>
    table?.table_id && typeof table.table_id === 'object' ? table.table_id : table;

const getFirstValue = (...values) =>
    values.find((value) => value !== null && value !== undefined && String(value).trim() !== '');

export const getPosTableId = (table) => {
    const details = getTableDetails(table);
    return getFirstValue(
        details?.Table_id,
        table?.Table_id,
        typeof table?.table_id !== 'object' ? table?.table_id : undefined
    );
};

export const includeUnmappedStoreTables = (mappings = [], storeTables = []) => {
    if (!Array.isArray(mappings) || !Array.isArray(storeTables)) return mappings;

    const mappedIds = new Set(
        mappings.map(getPosTableId).filter((id) => id !== undefined && id !== null).map(String)
    );
    const missingTables = storeTables.filter((table) => {
        const id = getPosTableId(table);
        return id !== undefined && id !== null && !mappedIds.has(String(id));
    }).map((table) => ({
        table_id: table,
        floor_id: table.Floor ?? table.floor ?? table.Floor_id ?? table.floor_id
    }));

    return [...mappings, ...missingTables];
};

const getFloorName = (value) => {
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (!value || typeof value !== 'object') return '';
    return String(
        value.Floor_Name ||
        value.floor_name ||
        value.Zone_Name ||
        value.zone_name ||
        value.Name ||
        value.name ||
        ''
    ).trim();
};

export const getPosTableFloorId = (table) => {
    const details = getTableDetails(table);
    const value = getFirstValue(
        table?.Floor_id?.Floor_id,
        table?.Floor_id?._id,
        table?.Floor_id?.id,
        table?.Floor_id,
        table?.floor_id?.Floor_id,
        table?.floor_id?._id,
        table?.floor_id?.id,
        table?.floor_id,
        details?.Floor_id?.Floor_id,
        details?.Floor_id?._id,
        details?.Floor_id?.id,
        details?.Floor_id,
        details?.floor_id?.Floor_id,
        details?.floor_id?._id,
        details?.floor_id?.id,
        details?.floor_id
    );
    if (value && typeof value === 'object') {
        return getFirstValue(value.Floor_id, value._id, value.id, value.floor_id);
    }
    return value;
};

const resolveFloorName = (table, floors, t) => {
    const details = getTableDetails(table);
    const directName =
        getFloorName(table?.Floor) ||
        getFloorName(table?.floor) ||
        getFloorName(table?.Floor_id) ||
        getFloorName(table?.floor_id) ||
        getFloorName(table?.Floor_Name) ||
        getFloorName(table?.floor_name) ||
        getFloorName(table?.Zone) ||
        getFloorName(table?.zone) ||
        getFloorName(table?.Zone_Name) ||
        getFloorName(table?.zone_name) ||
        getFloorName(details?.Floor) ||
        getFloorName(details?.floor) ||
        getFloorName(details?.Floor_id) ||
        getFloorName(details?.floor_id) ||
        getFloorName(details?.Floor_Name) ||
        getFloorName(details?.floor_name) ||
        getFloorName(details?.Zone) ||
        getFloorName(details?.zone) ||
        getFloorName(details?.Zone_Name) ||
        getFloorName(details?.zone_name);
    if (directName) return directName;

    const floorId = getPosTableFloorId(table);
    const matchingFloor = Array.isArray(floors)
        ? floors.find((floor) => {
            const candidateId = floor?.Floor_id ?? floor?._id ?? floor?.id ?? floor?.floor_id;
            return floorId != null && candidateId != null && String(candidateId) === String(floorId);
        })
        : null;
    return getFloorName(matchingFloor) ||
        (floorId != null ? t('floorFallback', { id: floorId, defaultValue: `Floor ${floorId}` }) : t('unassignedFloor', 'No floor assigned'));
};

export const getPosTableLabel = (table, floors, t) => {
    if (!table || typeof table !== 'object') return '';
    const details = getTableDetails(table);
    const name = getFirstValue(
        details?.['Table-name'],
        details?.Table_name,
        details?.table_name,
        details?.name,
        table?.['Table-name'],
        table?.Table_name,
        table?.table_name,
        table?.name
    );
    const tableName = name ? String(name).trim() : t('tableNameUnavailable', 'Unnamed table');
    const rawCapacity = getFirstValue(
        details?.['Seating-Persons_Count'],
        details?.Capacity,
        details?.capacity,
        table?.['Seating-Persons_Count'],
        table?.Capacity,
        table?.capacity
    );
    const capacity = Number(rawCapacity);
    const capacityLabel = Number.isFinite(capacity) && capacity > 0
        ? t('tableSeats', { count: capacity, defaultValue: `${capacity} seats` })
        : '';

    return [tableName, capacityLabel].filter(Boolean).join(' · ');
};

export const getPosTableGroups = (tables, floors, t) => {
    if (!Array.isArray(tables)) return [];
    const groups = new Map();

    tables.forEach((table, index) => {
        if (!table || typeof table !== 'object') return;
        const floorName = resolveFloorName(table, floors, t);
        const option = {
            key: `${getPosTableId(table) ?? 'table'}-${index}`,
            table,
            label: getPosTableLabel(table, floors, t),
            searchText: [
                getPosTableLabel(table, floors, t),
                floorName,
                getPosTableId(table)
            ].filter(Boolean).join(' ').toLocaleLowerCase()
        };
        if (!groups.has(floorName)) groups.set(floorName, []);
        groups.get(floorName).push(option);
    });

    return Array.from(groups, ([floorName, options]) => ({
        floorName,
        options: options.sort((left, right) => left.label.localeCompare(right.label))
    })).sort((left, right) => left.floorName.localeCompare(right.floorName));
};

export const getPosTablesForOrder = (tables = []) => {
    if (!Array.isArray(tables)) return [];

    const availableTables = tables.filter((table) => {
        const details = table?.table_id && typeof table.table_id === 'object'
            ? table.table_id
            : table;
        const status =
            details?.table_status ??
            details?.['Table-Booking-Status_id']?.Name ??
            details?.['Table-Booking-Status_id'] ??
            details?.status;
        const normalizedStatus = String(status ?? '').trim().toLowerCase();

        return (
            normalizedStatus === '' ||
            normalizedStatus === '1' ||
            normalizedStatus === 'empty' ||
            normalizedStatus === 'available'
        );
    });

    return availableTables.length > 0 ? availableTables : tables;
};

export const filterPosTableGroups = (groups, searchTerm) => {
    const term = String(searchTerm || '').trim().toLocaleLowerCase();
    if (!term) return groups;
    return groups
        .map((group) => ({
            ...group,
            options: group.options.filter((option) =>
                option.searchText.includes(term) || group.floorName.toLocaleLowerCase().includes(term)
            )
        }))
        .filter((group) => group.options.length > 0);
};
