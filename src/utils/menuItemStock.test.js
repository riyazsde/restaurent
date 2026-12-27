import {
    buildMenuItemStockPayload,
    filterDashboardStockAlerts,
    getMenuItemLowStockThreshold
} from './menuItemStock';

describe('menu item stock thresholds', () => {
    it('saves the configured threshold under the API field and reads it back', () => {
        const stockFields = buildMenuItemStockPayload({
            currentStock: '48',
            lowStockAlert: '3',
            trackStock: true
        });

        expect(stockFields).toEqual({
            'item-stock-quantity': 48,
            currentStock: 48,
            lowStockAlert: 3,
            low_stock_threshold: 3,
            trackStock: true
        });
        expect(getMenuItemLowStockThreshold({ low_stock_threshold: 3 })).toBe(3);
    });

    it('filters dashboard menu alerts using the saved threshold and preserves other alerts', () => {
        const alerts = [
            { item_name: 'Low cake stock', currentStock: 2, low_stock_threshold: 3 },
            { item_name: 'Enough cake stock', currentStock: 4, low_stock_threshold: 3 },
            { name: 'Ingredient alert', quantity: 1 }
        ];

        expect(filterDashboardStockAlerts(alerts)).toEqual([
            alerts[0],
            alerts[2]
        ]);
    });
});
