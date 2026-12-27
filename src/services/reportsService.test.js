import api from '../api/api';
import reportsService from './reportsService';

jest.mock('../api/api', () => ({
    __esModule: true,
    default: {
        get: jest.fn()
    }
}));

describe('reportsService period routes', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('uses the selected period response without making a dashboard request', async () => {
        const todaySellers = [{ item_name: 'Today item', total_quantity_sold: 6 }];
        const monthSellers = [{ item_name: 'Monthly item', total_quantity_sold: 173 }];

        api.get
            .mockResolvedValueOnce({ data: { data: { TopSellers: todaySellers } } })
            .mockResolvedValueOnce({ data: { data: { topSellers: monthSellers } } });

        const today = await reportsService.getReportByPeriod('Today');
        const month = await reportsService.getReportByPeriod('This Month');

        expect(today.TopSellers).toEqual(todaySellers);
        expect(month.TopSellers).toEqual(monthSellers);
        expect(api.get).toHaveBeenNthCalledWith(1, '/restaurant/reports_today', { params: {} });
        expect(api.get).toHaveBeenNthCalledWith(2, '/restaurant/reports_month', { params: {} });
        expect(api.get).toHaveBeenCalledTimes(2);
    });

    it('normalizes the settled-report response fields used by the report view', async () => {
        api.get.mockResolvedValue({
            data: {
                success: true,
                data: {
                    totalOrders: 1,
                    netSales: 2500,
                    tax: 250,
                    paymentAmounts: { cash: 2500 },
                    topSellers: [{ name: 'Cake', qty: 1, amount: 2500 }],
                    currency: 'XOF'
                }
            }
        });

        const report = await reportsService.getReportByPeriod('Today');

        expect(report).toMatchObject({
            totalOrders: 1,
            netSales: 2500,
            tax: 250,
            payment: { cash: 2500 },
            TopSellers: [{ name: 'Cake', qty: 1, amount: 2500 }],
            currency: 'XOF'
        });
    });

    it('uses the documented report filters and date range as query parameters', async () => {
        api.get.mockResolvedValue({ data: { data: { totalOrders: 6 } } });

        const report = await reportsService.getReportByPeriod(
            'Today',
            'six_month',
            '2026-06-01',
            '2026-12-01'
        );

        expect(report.TopSellers).toEqual([]);
        expect(api.get).toHaveBeenCalledWith('/restaurant/reports_today', {
            params: {
                filter: 'six_month',
                start_date: '2026-06-01',
                end_date: '2026-12-01'
            }
        });
    });

    it('uses the six-month and one-year report routes', async () => {
        api.get.mockResolvedValue({ data: { data: {} } });

        await reportsService.getReportByPeriod('Six Month');
        await reportsService.getReportByPeriod('One Year');

        expect(api.get).toHaveBeenNthCalledWith(1, '/restaurant/reports_six_month', { params: {} });
        expect(api.get).toHaveBeenNthCalledWith(2, '/restaurant/reports_one_year', { params: {} });
    });
});
