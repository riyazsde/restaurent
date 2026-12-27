import { summarizeReportTopSellers } from './reportTopSellers';

describe('summarizeReportTopSellers', () => {
    it('calculates quantity shares and totals across the scoped seller dataset', () => {
        const sellers = [
            { item_name: 'Seller A', total_quantity_sold: 41, item_price: 410 },
            { item_name: 'Seller B', total_quantity_sold: 35, item_price: 350 },
            { item_name: 'Seller C', total_quantity_sold: 30, item_price: 300 },
            { item_name: 'Seller D', total_quantity_sold: 27, item_price: 270 },
            { item_name: 'Seller E', total_quantity_sold: 120, item_price: 1200 }
        ];

        const summary = summarizeReportTopSellers(sellers);

        expect(summary.totalQuantity).toBe(253);
        expect(summary.totalRevenue).toBe(2530);
        expect(summary.sellers.slice(0, 4).map(seller => seller.quantityShare)).toEqual([
            47.4, 16.2, 13.8, 11.9
        ]);
        expect(summary.sellers.reduce((total, seller) => total + seller.quantityShare, 0)).toBe(100);
    });

    it('omits invalid seller rows and leaves revenue unavailable when the dataset is incomplete', () => {
        const summary = summarizeReportTopSellers([
            { item_name: 'Valid', total_quantity_sold: '2', revenue: '40' },
            { item_name: 'Missing revenue', total_quantity_sold: 1 },
            { item_name: 'Unknown', total_quantity_sold: 3, item_price: 30 },
            { item_name: 'Invalid quantity', total_quantity_sold: 'n/a', item_price: 10 }
        ]);

        expect(summary.sellers.map(seller => seller.item_name)).toEqual(['Valid', 'Missing revenue']);
        expect(summary.totalQuantity).toBe(3);
        expect(summary.totalRevenue).toBeNull();
    });

    it('normalizes the name, quantity, and amount fields returned by financial reports', () => {
        const summary = summarizeReportTopSellers([
            { name: 'Cake', qty: 1, amount: 2500 }
        ]);

        expect(summary.sellers).toEqual([
            expect.objectContaining({
                item_name: 'Cake',
                quantity: 1,
                revenue: 2500,
                quantityShare: 100
            })
        ]);
        expect(summary.totalRevenue).toBe(2500);
    });
});
