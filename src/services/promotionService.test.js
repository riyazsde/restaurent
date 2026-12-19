jest.mock('../api/api', () => ({
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn()
}));

import api from '../api/api';
import promotionService from './promotionService';

describe('promotionService structured POS coupons', () => {
    beforeEach(() => {
        api.post.mockReset();
        api.put.mockReset();
        api.get.mockReset();
        api.patch.mockReset();
        api.delete.mockReset();
    });

    it('sends the structured eligibility and discount fields when creating a coupon', async () => {
        const coupon = {
            coupon_name: 'Welcome 10%',
            coupon_code: 'WELCOME10',
            category: 'POS',
            offer: '10% off the POS order',
            discount_type: 'percentage',
            discount_value: 10,
            valid_from: '2026-11-01T00:00:00.000Z',
            valid_to: '2026-12-31T23:59:59.999Z',
            minimum_order_amount: 1000,
            applicable_item_ids: [101, 102],
            usage_limit: 50,
            Status: true
        };
        api.post.mockResolvedValue({ data: { success: true } });

        await promotionService.create(coupon);

        expect(api.post).toHaveBeenCalledWith(
            '/promotions/create',
            coupon
        );
    });

    it('keeps legacy promotions free of empty structured-rule fields', async () => {
        const promotion = {
            coupon_name: 'Legacy offer',
            coupon_code: 'LEGACY',
            category: 'Marketing',
            offer: 'A text-only offer'
        };
        api.post.mockResolvedValue({ data: { success: true } });

        await promotionService.create(promotion);

        expect(api.post).toHaveBeenCalledWith('/promotions/create', {
            ...promotion,
            Status: true
        });
    });

    it('loads restaurant promotions using the new route and documented query names', async () => {
        api.get.mockResolvedValue({ data: { success: true, data: [] } });

        await promotionService.getAll({
            page: 2,
            limit: 10,
            search: 'happy',
            status: true
        });

        expect(api.get).toHaveBeenCalledWith('/promotions/getall', {
            params: { page: 2, limit: 10, search: 'happy', Status: true }
        });
    });

    it('uses the promotion detail, update, status, and delete routes', async () => {
        api.get.mockResolvedValue({ data: { success: true } });
        api.put.mockResolvedValue({ data: { success: true } });
        api.patch.mockResolvedValue({ data: { success: true } });
        api.delete.mockResolvedValue({ data: { success: true } });

        await promotionService.getById(12);
        await promotionService.update({
            Promotion_id: 12,
            coupon_name: 'Happy Hour',
            coupon_code: 'HAPPY40',
            category: 'Happy hour',
            offer: '2000 XOF off orders over 5000 XOF',
            Status: true
        });
        await promotionService.toggleStatus(12, false);
        await promotionService.delete(12);

        expect(api.get).toHaveBeenCalledWith('/promotions/getbyid/12');
        expect(api.put).toHaveBeenCalledWith('/promotions/update', expect.objectContaining({
            Promotion_id: 12,
            coupon_name: 'Happy Hour'
        }));
        expect(api.patch).toHaveBeenCalledWith('/promotions/status/12', { Status: false });
        expect(api.delete).toHaveBeenCalledWith('/promotions/delete/12');
    });
});
