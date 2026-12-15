import api from '../api/api';
import paymentTypeService from './paymentTypeService';

jest.mock('../api/api', () => ({
    __esModule: true,
    default: {
        get: jest.fn(),
        post: jest.fn(),
        put: jest.fn(),
        delete: jest.fn()
    }
}));

describe('payment tender description persistence', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('creates and updates an isolated tender with its description intact', async () => {
        const description = 'Audit test tender - no external processing';
        const payload = {
            id: 1031,
            Name: 'QA Cash1031',
            Status: true,
            Details: description,
            nodes: description,
            PaymentOption: [{
                option: 'QA Cash1031',
                Details: description,
                description,
                _id: 1031
            }]
        };

        api.post.mockResolvedValue({ data: { success: true, data: payload } });
        api.put.mockResolvedValue({ data: { success: true, data: payload } });
        api.get.mockResolvedValue({
            data: { success: true, data: [payload] }
        });

        await paymentTypeService.createPaymentType(payload);
        await paymentTypeService.updatePaymentType(payload);

        expect(api.post).toHaveBeenCalledWith(
            '/restaurant/payment_type/create',
            payload
        );
        expect(api.post).toHaveBeenCalledWith(
            '/restaurant/payment_options/create',
            expect.objectContaining({
                Details: description,
                nodes: description,
                PaymentOption: expect.arrayContaining([
                    expect.objectContaining({ Details: description })
                ])
            })
        );
        expect(api.put).toHaveBeenCalledWith(
            '/restaurant/payment_type/update',
            payload
        );
        expect(api.put).toHaveBeenCalledWith(
            '/restaurant/payment_options/update',
            expect.objectContaining({
                Details: description,
                nodes: description
            })
        );

        const reloaded = await paymentTypeService.getPaymentTypesByAuth();
        expect(reloaded.data[0].Details).toBe(description);
        expect(reloaded.data[0].PaymentOption[0].Details).toBe(description);
    });

    it('updates a known POS payment option using the payment options update endpoint', async () => {
        api.put.mockResolvedValue({ data: { success: true } });

        await paymentTypeService.updatePaymentOption(42, { Status: true });

        expect(api.put).toHaveBeenCalledWith(
            '/restaurant/payment_options/update',
            { Status: true, id: 42 }
        );
    });
});
