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
});
