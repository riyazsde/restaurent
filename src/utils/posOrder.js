export const getPosOrderRecord = (response) => {
    let record = response;
    for (let depth = 0; depth < 3 && record && typeof record === 'object'; depth += 1) {
        if (record.order && typeof record.order === 'object') return record.order;
        if (!record.data || typeof record.data !== 'object') break;
        record = record.data;
    }
    return record;
};

export const getPosOrderId = (response) => {
    const record = getPosOrderRecord(response);
    return record?.POS_Order_id ?? record?.Order_id ?? null;
};

const DISPATCHED_ITEM_STATUSES = new Set([
    'in_kitchen',
    'cooking',
    'ready',
    'served',
    'completed',
    'cancelled'
]);

export const getUndispatchedPosOrderItems = (requestedItems = [], orderRecord = null) => {
    const itemsToDispatch = Array.isArray(requestedItems) ? requestedItems : [];
    const savedItems = Array.isArray(orderRecord?.items) ? orderRecord.items : [];
    const dispatchedItemIds = new Set(
        savedItems
            .filter((item) => DISPATCHED_ITEM_STATUSES.has(
                String(item?.item_status ?? item?.item_status_label ?? '')
                    .trim()
                    .toLowerCase()
                    .replace(/[\s-]+/g, '_')
            ))
            .map((item) => String(item?.item_id ?? ''))
    );
    const includedItemIds = new Set();

    return itemsToDispatch.filter((item) => {
        const itemId = String(item?.item_id ?? '');
        if (!itemId || includedItemIds.has(itemId) || dispatchedItemIds.has(itemId)) {
            return false;
        }
        includedItemIds.add(itemId);
        return true;
    });
};
