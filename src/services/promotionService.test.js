jest.mock('../api/api', () => ({
    post: jest.fn(),
    put: jest.fn()
}));

import api from '../api/api';
import promotionService from './promotionService';

describe('promotionService structured POS coupons', () => {
    beforeEach(() => {
        api.post.mockReset();
        api.put.mockReset();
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
            '/restaurant/promotions/create',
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

        expect(api.post).toHaveBeenCalledWith('/restaurant/promotions/create', {
            ...promotion,
            Status: true
        });
    });
});
