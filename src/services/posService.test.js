jest.mock('../api/api', () => ({
  post: jest.fn(),
  get: jest.fn()
}));

import api from '../api/api';
import useAuthStore from '../store/authStore';
import posService from './posService';

describe('POS Stripe payment endpoints', () => {
  beforeEach(() => {
    api.post.mockReset();
    api.get.mockReset();
    useAuthStore.setState({ userRole: 'Restaurant' });
  });

  describe('POS order creation errors', () => {
    beforeEach(() => {
      api.post.mockReset();
    });

    it('sends the client order ID and normalized dining option to the create endpoint', async () => {
      api.post.mockResolvedValue({ data: { success: true } });
      const request = {
        client_order_id: 'qa-rst022-fresh-lime-001',
        Dining_Option: 'take-away',
        Tax: 325,
        items: [{ item_id: 101, item_Quentry: 1, item_Variants_id: 12 }]
      };

      await posService.createPosOrder(request);

      expect(api.post).toHaveBeenCalledWith(
        '/restaurant/pos_order/create',
        expect.objectContaining({
          client_order_id: request.client_order_id,
          Dining_Option: 'Take Away',
          Tax: 325,
          items: request.items
        })
      );
    });

    it('preserves backend validation details for the checkout UI', async () => {
      api.post.mockRejectedValue({
        response: {
          status: 400,
          data: {
            message: 'Validation error',
            errors: [{ path: 'items.0.item_id', msg: 'is required' }]
          }
        }
      });

      await expect(posService.createPosOrder({ items: [] })).rejects.toMatchObject({
        message: 'Validation error',
        status: 400,
        validationErrors: ['items.0.item_id: is required'],
        isValidationError: true
      });
    });

    it('preserves backend field_errors for the checkout UI', async () => {
      api.post.mockRejectedValue({
        response: {
          status: 400,
          data: {
            success: false,
            code: 'VALIDATION_ERROR',
            message: 'items[0].item_Quentry: Item quantity is required for each item',
            field_errors: {
              'items[0].item_Quentry': 'Item quantity is required for each item'
            }
          }
        }
      });

      await expect(posService.createPosOrder({ items: [] })).rejects.toMatchObject({
        status: 400,
        validationErrors: [
          'items[0].item_Quentry: Item quantity is required for each item'
        ],
        isValidationError: true
      });
    });
  });

  it('uses the restaurant payment routes by default', async () => {
    api.post.mockResolvedValue({ data: { success: true } });

    await posService.createStripePaymentLink(123);
    await posService.cancelStripePayment(123);

    expect(api.post).toHaveBeenNthCalledWith(
      1,
      '/restaurant/pos_order/123/payment-link',
      {}
    );
    expect(api.post).toHaveBeenNthCalledWith(
      2,
      '/restaurant/pos_order/123/payment/cancel'
    );
  });

  it('creates a cash payment on the restaurant route without sending an amount', async () => {
    const paymentData = {
      Order_id: 429,
      Payment_Options_id: 5,
      payment_method: 'Cash',
      paymentStatus: 'Success'
    };
    api.post.mockResolvedValue({ data: { success: true } });

    await posService.createPayment(paymentData);

    expect(api.post).toHaveBeenCalledWith(
      '/restaurant/payment_by_restaurant/create-payment',
      paymentData
    );
  });

  it('uses the restaurant cash-payment route with an employee token', async () => {
    useAuthStore.setState({ userRole: 'Employee' });
    const paymentData = {
      Order_id: 429,
      Payment_Options_id: 5,
      payment_method: 'Cash',
      paymentStatus: 'Success'
    };
    api.post.mockResolvedValue({ data: { success: true } });

    await posService.createPayment(paymentData);

    expect(api.post).toHaveBeenCalledWith(
      '/restaurant/payment_by_restaurant/create-payment',
      paymentData
    );
  });

  it('uses restaurant payment routes with an employee token and preserves confirmation status', async () => {
    useAuthStore.setState({ userRole: 'Employee' });
    api.post.mockResolvedValue({ data: { success: true }, status: 202 });

    const response = await posService.confirmStripePayment(456);

    expect(api.post).toHaveBeenCalledWith(
      '/restaurant/pos_order/456/payment/confirm'
    );
    expect(response).toEqual({ success: true, httpStatus: 202 });
  });

  it('uses the restaurant payment route for employees regardless of role casing', async () => {
    useAuthStore.setState({ userRole: 'employee' });
    api.post.mockResolvedValue({ data: { success: true }, status: 200 });

    await posService.createStripePaymentLink(789);

    expect(api.post).toHaveBeenCalledWith(
      '/restaurant/pos_order/789/payment-link',
      {}
    );
  });

  it('creates split cash payments on the authenticated restaurant route and returns the HTTP status', async () => {
    const payload = {
      Order_id: 1042,
      paymentStatus: 'Success',
      payment_method: 'Cash',
      idempotency_key: 'order-1042-split-once',
      payments: [
        { payer: 'Alice', amount: 5000, payment_method: 'Cash' },
        { payer: 'Bob', amount: 7000, payment_method: 'Cash' }
      ]
    };
    api.post.mockResolvedValue({ data: { success: true }, status: 201 });

    const response = await posService.createSplitPayment(payload);

    expect(api.post).toHaveBeenCalledWith(
      '/restaurant/payment_by_restaurant/split-payment',
      payload
    );
    expect(response).toEqual({ success: true, httpStatus: 201 });
  });

  it('uses the employee split-payment and order-verification routes', async () => {
    useAuthStore.setState({ userRole: 'Employee' });
    api.post.mockResolvedValue({ data: { success: true }, status: 200 });
    api.get.mockResolvedValue({ data: { success: true } });

    await posService.createSplitPayment({ Order_id: 456 });
    await posService.getOrderById(456);

    expect(api.post).toHaveBeenCalledWith(
      '/employee/payment_by_restaurant/split-payment',
      { Order_id: 456 }
    );
    expect(api.get).toHaveBeenCalledWith('/employee/pos_order/getbyid/456');
  });

  it('creates, reads, and confirms a split settlement using restaurant-scoped routes', async () => {
    const payload = {
      mode: 'custom',
      idempotency_key: 'order-429-custom-v1',
      payers: [
        { payer: 'Alice', payment_method: 'Cash', amount: 2500 },
        { payer: 'Bob', payment_method: 'Cash', amount: 2488 }
      ]
    };
    api.post.mockResolvedValue({ data: { success: true }, status: 201 });
    api.get.mockResolvedValue({ data: { success: true, data: { order_id: 429 } } });

    await posService.createSplitSettlement(429, payload);
    await posService.getSplitSettlement(429);
    await posService.confirmCashSplitShare(429, 0);

    expect(api.post).toHaveBeenNthCalledWith(
      1,
      '/restaurant/pos_order/429/split-settlement',
      payload
    );
    expect(api.get).toHaveBeenCalledWith('/restaurant/pos_order/429/split-settlement');
    expect(api.post).toHaveBeenNthCalledWith(
      2,
      '/restaurant/pos_order/429/split-settlement/0/cash/confirm'
    );
  });

  it('uses restaurant split settlement routes with an employee token', async () => {
    useAuthStore.setState({ userRole: 'Employee' });
    api.post.mockResolvedValue({ data: { success: true }, status: 200 });
    api.get.mockResolvedValue({ data: { success: true, data: {} } });

    await posService.createSplitSettlement(456, { mode: 'equal' });
    await posService.getSplitSettlement(456);
    await posService.confirmCashSplitShare(456, 1);

    expect(api.post).toHaveBeenNthCalledWith(
      1,
      '/restaurant/pos_order/456/split-settlement',
      { mode: 'equal' }
    );
    expect(api.get).toHaveBeenCalledWith('/restaurant/pos_order/456/split-settlement');
    expect(api.post).toHaveBeenNthCalledWith(
      2,
      '/restaurant/pos_order/456/split-settlement/1/cash/confirm'
    );
  });

  it('applies restaurant-scoped coupon and manual discounts to the saved order', async () => {
    const couponRequest = { coupon_code: 'WELCOME10' };
    const manualRequest = {
      manual_discount: 500,
      reason: 'Manager-approved goodwill adjustment'
    };
    api.post.mockResolvedValue({
      data: { success: true, data: { order_id: 429, total: 4488 } },
      status: 200
    });

    await posService.applyPosOrderDiscount(429, couponRequest);
    await posService.applyPosOrderDiscount(429, manualRequest);

    expect(api.post).toHaveBeenNthCalledWith(
      1,
      '/restaurant/pos_order/429/discount/apply',
      couponRequest
    );
    expect(api.post).toHaveBeenNthCalledWith(
      2,
      '/restaurant/pos_order/429/discount/apply',
      manualRequest
    );
  });

  it('applies discounts through the restaurant order route with an employee token', async () => {
    useAuthStore.setState({ userRole: 'Employee' });
    const discountRequest = { coupon_code: 'WELCOME10' };
    api.post.mockResolvedValue({ data: { success: true, data: { total: 4488 } }, status: 200 });

    await posService.applyPosOrderDiscount(456, discountRequest);

    expect(api.post).toHaveBeenCalledWith(
      '/restaurant/pos_order/456/discount/apply',
      discountRequest
    );
  });
});
