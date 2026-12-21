export function getOrderTitle(order) {
    const diningOption = String(order?.Dining_Option || 'Dine in')
        .trim()
        .toLowerCase();

    if (diningOption !== 'dine in') {
        return order?.Dining_Option || 'Order';
    }

    const rawName =
        order?.Table?.['Table-name'] ??
        order?.Table?.table_name ??
        order?.Table?.name;
    const tableName = String(rawName ?? '')
        .trim()
        .replace(/^table\s+/i, '');

    return tableName ? `Dine in / Table ${tableName}` : 'Dine in';
}
