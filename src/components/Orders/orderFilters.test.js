import { filterOrders } from './orderFilters';

describe('filterOrders', () => {
    const now = new Date(2026, 11, 22, 12);
    const orders = [
        { id: 1, CreateAt: '2026-12-22T09:00:00', Order_Status: 'Preparing' },
        { id: 2, CreateAt: '2026-12-21T09:00:00', Order_Status: 'Completed' },
        { id: 3, CreateAt: '2026-12-22T10:00:00', Order_Status: 'Completed' }
    ];

    it('defaults to today and includes every status', () => {
        expect(filterOrders({ orders, now }).map((order) => order.id)).toEqual([1, 3]);
    });

    it('shows orders from every date when the all-dates option is selected', () => {
        expect(filterOrders({ orders, dateFilter: 'all', now })).toHaveLength(3);
    });

    it('combines the date and status filters', () => {
        expect(filterOrders({
            orders,
            dateFilter: 'today',
            statusFilter: 'completed',
            now
        }).map((order) => order.id)).toEqual([3]);
    });
});
