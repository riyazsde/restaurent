const getOrderDate = (order) => {
    const value = order?.CreateAt
        ?? order?.createdAt
        ?? order?.created_at
        ?? order?.Order_Date
        ?? order?.order_date;
    if (!value) return null;

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
};

const isSameLocalDay = (first, second) =>
    first.getFullYear() === second.getFullYear()
    && first.getMonth() === second.getMonth()
    && first.getDate() === second.getDate();

export const filterOrders = ({
    orders,
    searchQuery = '',
    dateFilter = 'today',
    statusFilter = 'all',
    now = new Date()
}) => {
    if (!Array.isArray(orders)) return [];

    const query = searchQuery.trim().toLowerCase();
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const weekStart = new Date(now);
    weekStart.setHours(0, 0, 0, 0);
    weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));

    return orders.filter((order) => {
        const orderDate = getOrderDate(order);
        if (dateFilter === 'today' && (!orderDate || !isSameLocalDay(orderDate, now))) return false;
        if (dateFilter === 'yesterday' && (!orderDate || !isSameLocalDay(orderDate, yesterday))) return false;
        if (dateFilter === 'thisWeek' && (!orderDate || orderDate < weekStart || orderDate > now)) return false;

        const orderStatus = String(order?.Order_Status || order?.order_status || order?.status || '')
            .trim()
            .toLowerCase()
            .replace(/[\s_-]+/g, '');
        if (statusFilter !== 'all' && orderStatus !== statusFilter) return false;

        if (!query) return true;

        const orderId = String(order.POS_Order_id ?? order._id ?? order.id ?? order.Order_id ?? '').toLowerCase();
        const customerName = String(
            order.Customer?.Name
            || order.Customer?.phone
            || order.Customer_name
            || order.customer?.name
            || ''
        ).toLowerCase();
        const tableNumber = String(
            order.Table?.['Table-name']
            || order.Table?.table_name
            || order.Table?.name
            || order.Table_id
            || order.table_number
            || order.Table_number
            || order.table_id
            || ''
        ).toLowerCase();
        const diningOption = String(order.Dining_Option || order.dining_option || '').toLowerCase();
        const paymentStatus = String(
            order.payment_status
            || order.paymentStatus
            || order.Payment_Status
            || order.PaymentStatus
            || ''
        ).toLowerCase();
        const itemMatch = (order.items || []).some((item) => {
            const name = String(item.Item?.item_name || item.Item?.['item-name'] || '').toLowerCase();
            const addon = String(item.Addon?.Addons || '').toLowerCase();
            const variant = String(item.Variant?.Variants || '').toLowerCase();
            return name.includes(query) || addon.includes(query) || variant.includes(query);
        });

        return orderId.includes(query)
            || customerName.includes(query)
            || tableNumber.includes(query)
            || diningOption.includes(query)
            || orderStatus.includes(query)
            || paymentStatus.includes(query)
            || itemMatch;
    });
};
