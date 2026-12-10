import { isSavedPaymentMethodRequired } from './subscriptionErrors';

describe('isSavedPaymentMethodRequired', () => {
  test.each([
    [{ response: { data: { code: 'PAYMENT_METHOD_REQUIRED' } } }, true],
    [{ data: { message: 'No saved card is available' } }, true],
    [{ message: 'Card was declined' }, false],
    [{ message: 'Network request failed' }, false]
  ])('recognizes saved-card setup errors: %s', (error, expected) => {
    expect(isSavedPaymentMethodRequired(error)).toBe(expected);
  });
});
