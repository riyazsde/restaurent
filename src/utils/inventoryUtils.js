import { formatCurrency } from './currencyUtils';

export const getInventoryCategoryId = (category) =>
    category?.inventory_category_id ??
    category?.Inventory_category_id ??
    category?.category_id ??
    category?.Category_id ??
    category?.id ??
    category?._id;

export const getInventoryCategoryName = (category) =>
    category?.category_name ??
    category?.Category_name ??
    category?.inventory_category_name ??
    category?.Inventory_category_name ??
    category?.name ??
    category?.Name ??
    '';

export const getInventoryErrorMessage = (error) => {
    const data = error?.response?.data ?? error?.data ?? error;
    const rawErrors = data?.field_errors ?? data?.validationErrors ?? data?.errors;
    let details = '';

    if (Array.isArray(rawErrors)) {
        details = rawErrors.map((entry) => {
            if (typeof entry === 'string') return entry;
            const field = entry?.path || entry?.param || entry?.field;
            const message = entry?.msg || entry?.message || entry?.error;
            return message ? (field ? `${field}: ${message}` : String(message)) : '';
        }).filter(Boolean).join(', ');
    } else if (rawErrors && typeof rawErrors === 'object') {
        details = Object.entries(rawErrors).map(([field, value]) => {
            const message = Array.isArray(value) ? value.join(', ') : String(value);
            return message ? `${field}: ${message}` : '';
        }).filter(Boolean).join(', ');
    } else if (typeof rawErrors === 'string') {
        details = rawErrors;
    }

    const message = data?.message || error?.message || '';
    if (message && details && message !== details) return `${message}: ${details}`;
    return details || message;
};

/**
 * Calculates stock status based on current stock, min/max thresholds, and expiry date
 */
export const calculateStockStatus = (currentStock, minStock, maxStock, expiryDate) => {
    const today = new Date();
    const expiry = new Date(expiryDate);
    
    // Check expiry first
    if (expiryDate && !isNaN(expiry.getTime())) {
        const daysLeft = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));
        if (daysLeft < 0) return 'Expired';
        if (daysLeft <= 7) return 'Expiring Soon'; // Arbitrary 7-day threshold for 'Soon'
    }

    const current = parseFloat(currentStock) || 0;
    const min = parseFloat(minStock) || 0;
    const max = parseFloat(maxStock) || 0;

    if (current <= min) return 'Critical';
    if (current > min && current <= min * 1.5) return 'Low Stock';
    if (current >= max && max > 0) return 'Overstocked';
    
    return 'OK';
};

/**
 * Calculates total value of the inventory item
 */
export const calculateTotalValue = (quantity, costPerUnit) => {
    const qty = parseFloat(quantity) || 0;
    const cost = parseFloat(costPerUnit) || 0;
    return qty * cost;
};

/**
 * Calculates days to expiry
 */
export const calculateDaysToExpiry = (expiryDate) => {
    if (!expiryDate) return null;
    const today = new Date();
    const expiry = new Date(expiryDate);
    if (isNaN(expiry.getTime())) return null;
    
    return Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));
};

const parseInventoryNumber = (...values) => {
    const value = values.find(candidate => candidate !== null && candidate !== undefined && candidate !== '');
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
};

export const getInventoryItemMetrics = (item = {}) => {
    const current = parseInventoryNumber(item.on_hand_quantity, item.on_hand, item.quantity, item.stock);
    const min = parseInventoryNumber(item.minimum_stock, item.min_stock, item.min);
    const max = parseInventoryNumber(item.maximum_stock, item.max_stock, item.max);
    const cost = parseInventoryNumber(item.cost_per_unit, item.costPerUnit);
    const expiry = item.expiry_date || item.expiryDate || null;

    return {
        current,
        min,
        max,
        cost,
        expiry,
        status: calculateStockStatus(current, min, max, expiry),
        totalValue: calculateTotalValue(current, cost)
    };
};

/**
 * Computes aggregate statistics from a list of inventory items.
 * Use this when the backend does not provide a dedicated statistics endpoint.
 */
export const computeInventoryStatistics = (items = []) => {
    let okCount = 0;
    let lowStockCount = 0;
    let criticalCount = 0;
    let expiringCount = 0;
    let expiredCount = 0;
    let overstockedCount = 0;
    let totalValue = 0;

    items.forEach(item => {
        const { status, totalValue: itemValue } = getInventoryItemMetrics(item);
        
        if (status === 'OK') okCount++;
        if (status === 'Low Stock') lowStockCount++;
        if (status === 'Critical') criticalCount++;
        if (status === 'Expiring Soon') expiringCount++;
        if (status === 'Expired') expiredCount++;
        if (status === 'Overstocked') overstockedCount++;

        totalValue += itemValue;
    });

    return {
        total_items: items.length,
        ok_count: okCount,
        low_stock_count: lowStockCount,
        critical_count: criticalCount,
        expiring_count: expiringCount,
        expired_count: expiredCount,
        overstocked_count: overstockedCount,
        total_value: totalValue
    };
};

export { formatCurrency };
