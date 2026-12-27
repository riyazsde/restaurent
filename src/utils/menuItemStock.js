export const getMenuItemLowStockThreshold = (item) => {
    const value = item?.low_stock_threshold ?? item?.lowStockAlert;
    if (value === null || value === undefined || value === '') return null;

    const threshold = Number(value);
    return Number.isFinite(threshold) ? threshold : null;
};

export const buildMenuItemStockPayload = (formData = {}) => {
    const stockQuantity = parseInt(formData.currentStock || formData.itemStockQuantity, 10) || 0;
    const lowStockThreshold = parseInt(formData.lowStockAlert, 10) || 0;

    return {
        'item-stock-quantity': stockQuantity,
        currentStock: stockQuantity,
        lowStockAlert: lowStockThreshold,
        low_stock_threshold: lowStockThreshold,
        trackStock: Boolean(formData.trackStock)
    };
};

export const filterDashboardStockAlerts = (alerts = []) => {
    if (!Array.isArray(alerts)) return [];

    return alerts.filter((alert) => {
        const threshold = getMenuItemLowStockThreshold(alert);
        if (threshold === null) return true;

        const stockValue = [
            alert?.currentStock,
            alert?.current_stock,
            alert?.['item-stock-quantity'],
            alert?.quantity,
            alert?.stock
        ].find((value) => value !== null && value !== undefined && value !== '');
        const stock = Number(stockValue);

        return stockValue === undefined || !Number.isFinite(stock) || stock <= threshold;
    });
};
