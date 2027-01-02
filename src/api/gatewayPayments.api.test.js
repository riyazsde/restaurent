import api from './api';
import { gatewayPaymentsApi } from './gatewayPayments.api';

jest.mock('./api', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn()
  }
}));

describe('gateway payments API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('starts a mobile money collection with the idempotency key in the header', async () => {
    const payload = {
      provider: 'orange',
      country: 'CI',
      environment: 'test',
      order_id: 519
    };
    api.post.mockResolvedValue({ data: { data: { reference: 'collection-1' } } });

    await gatewayPaymentsApi.startMobileMoneyCollection(payload, 'order-519-orange-test-1');

    expect(api.post).toHaveBeenCalledWith(
      '/payments/mobile-money/collections',
      payload,
      { headers: { 'Idempotency-Key': 'order-519-orange-test-1' } }
    );
  });

  it('encodes gateway identifiers in check, update, and refresh paths', async () => {
    api.post.mockResolvedValue({ data: {} });
    api.put.mockResolvedValue({ data: {} });

    await gatewayPaymentsApi.check('CI', 'mtn', 'test');
    await gatewayPaymentsApi.update('CI', 'mtn', 'test', { enabled: true });
    await gatewayPaymentsApi.refreshMobileMoneyCollection('reference/with space');
    await gatewayPaymentsApi.provisionConnector(18, 'CI', 'orange', 'live', {
      merchant_account_id: 'wallet-1',
      connector_url: 'https://connector.example',
      connector_token: 'connector-secret'
    });

    expect(api.post).toHaveBeenNthCalledWith(1, '/payments/gateways/CI/mtn/test/check');
    expect(api.put).toHaveBeenCalledWith(
      '/payments/gateways/CI/mtn/test',
      { enabled: true }
    );
    expect(api.post).toHaveBeenNthCalledWith(
      2,
      '/payments/mobile-money/collections/reference%2Fwith%20space/refresh'
    );
    expect(api.put).toHaveBeenNthCalledWith(
      2,
      '/payments/gateways/restaurants/18/CI/orange/live/connector',
      {
        merchant_account_id: 'wallet-1',
        connector_url: 'https://connector.example',
        connector_token: 'connector-secret'
      }
    );
  });

  it('surfaces unsuccessful gateway API responses', async () => {
    api.get.mockResolvedValue({
      data: { success: false, message: 'Gateway list is unavailable' }
    });

    await expect(gatewayPaymentsApi.list()).rejects.toThrow('Gateway list is unavailable');
  });

  it('passes merchant gateway scope filters to the gateway list', async () => {
    api.get.mockResolvedValue({
      data: { success: true, data: { methods: [] } }
    });

    await gatewayPaymentsApi.list({
      country: 'GH',
      environment: 'test',
      branch_id: 'branch-1',
      currency: 'GHS'
    });

    expect(api.get).toHaveBeenCalledWith('/payments/gateways', {
      params: {
        country: 'GH',
        environment: 'test',
        branch_id: 'branch-1',
        currency: 'GHS'
      }
    });
  });

  it('starts or resumes Stripe onboarding with the restaurant business country', async () => {
    const onboardingRequest = { country: 'CI', business_type: 'company' };
    api.post.mockResolvedValue({
      data: { success: true, data: { account_id: 'acct_123', onboarding_url: 'https://connect.stripe.com/setup/example' } }
    });

    await gatewayPaymentsApi.startStripeConnectOnboarding(onboardingRequest);

    expect(api.post).toHaveBeenCalledWith(
      '/payments/stripe/connect/onboarding',
      onboardingRequest
    );
  });

  it('checks Stripe Connect status for the signed-in restaurant', async () => {
    api.get.mockResolvedValue({
      data: { success: true, data: { account_id: null, onboarding_complete: false } }
    });

    await gatewayPaymentsApi.getStripeConnectStatus();

    expect(api.get).toHaveBeenCalledWith('/payments/stripe/connect/status');
  });
});
