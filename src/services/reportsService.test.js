import api from '../api/api';
import reportsService from './reportsService';

jest.mock('../api/api', () => ({
    __esModule: true,
    default: {
        get: jest.fn()
    }
}));

describe('reportsService period-scoped top sellers', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('uses top sellers from the selected period response, not the dashboard response', async () => {
        const todaySellers = [{ item_name: 'Today item', total_quantity_sold: 6 }];
        const monthSellers = [{ item_name: 'Monthly item', total_quantity_sold: 173 }];
        const dashboardSellers = [{ item_name: 'Unscoped dashboard item', total_quantity_sold: 999 }];

        api.get
            .mockResolvedValueOnce({ data: { data: { TopSellers: todaySellers } } })
            .mockResolvedValueOnce({ data: { data: { TopSellers: dashboardSellers } } })
            .mockResolvedValueOnce({ data: { data: { topSellers: monthSellers } } })
            .mockResolvedValueOnce({ data: { data: { TopSellers: dashboardSellers } } });

        const today = await reportsService.getReportByPeriod('Today');
        const month = await reportsService.getReportByPeriod('This Month');

        expect(today.TopSellers).toEqual(todaySellers);
        expect(month.TopSellers).toEqual(monthSellers);
        expect(api.get).toHaveBeenNthCalledWith(1, '/restaurant/reports/reports_today', { params: {} });
        expect(api.get).toHaveBeenNthCalledWith(3, '/restaurant/reports/reports_month', { params: {} });
    });

    it('does not use dashboard sellers when the selected period has none', async () => {
        api.get
            .mockResolvedValueOnce({ data: { data: { totalOrders: 6 } } })
            .mockResolvedValueOnce({ data: { data: { TopSellers: [{ item_name: 'Dashboard', total_quantity_sold: 3 }] } } });

        const report = await reportsService.getReportByPeriod('Today');

        expect(report.TopSellers).toEqual([]);
    });
});
