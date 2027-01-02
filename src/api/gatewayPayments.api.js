import api from './api';

const gatewayPath = (country, provider, environment) =>
  `/payments/gateways/${encodeURIComponent(country)}/${encodeURIComponent(provider)}/${encodeURIComponent(environment)}`;

const ensureSuccessfulResponse = (response) => {
  if (response?.data?.success === false || response?.data?.data?.success === false) {
    throw new Error(response.data.message || response.data.data?.message || 'Payment gateway request failed.');
  }
  return response;
};

export const gatewayPaymentsApi = {
  list: (params = {}) => {
    const request = Object.keys(params).length
      ? api.get('/payments/gateways', { params })
      : api.get('/payments/gateways');
    return request.then(ensureSuccessfulResponse);
  },

  check: (country, provider, environment) =>
    api.post(`${gatewayPath(country, provider, environment)}/check`).then(ensureSuccessfulResponse),

  update: (country, provider, environment, data) =>
    api.put(gatewayPath(country, provider, environment), data).then(ensureSuccessfulResponse),

  provisionConnector: (restaurantId, country, provider, environment, data) =>
    api.put(
      `/payments/gateways/restaurants/${encodeURIComponent(restaurantId)}/${encodeURIComponent(country)}/${encodeURIComponent(provider)}/${encodeURIComponent(environment)}/connector`,
      data
    ).then(ensureSuccessfulResponse),

  startMobileMoneyCollection: (data, idempotencyKey) =>
    api.post('/payments/mobile-money/collections', data, {
      headers: { 'Idempotency-Key': idempotencyKey }
    }).then(ensureSuccessfulResponse),

  refreshMobileMoneyCollection: (reference) =>
    api.post(`/payments/mobile-money/collections/${encodeURIComponent(reference)}/refresh`)
      .then(ensureSuccessfulResponse),

  startStripeConnectOnboarding: (data) =>
    api.post('/payments/stripe/connect/onboarding', data).then(ensureSuccessfulResponse),

  getStripeConnectStatus: () =>
    api.get('/payments/stripe/connect/status').then(ensureSuccessfulResponse)
};
