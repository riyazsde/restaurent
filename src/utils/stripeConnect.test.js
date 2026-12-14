import { getRestaurantBusinessCountryCode, getStripeConnectState } from './stripeConnect';

describe('Stripe Connect status', () => {
    it('distinguishes unconnected, incomplete, and completed accounts', () => {
        expect(getStripeConnectState({ account_id: null, onboarding_complete: false })).toBe('notConnected');
        expect(getStripeConnectState({ account_id: 'acct_123', onboarding_complete: false })).toBe('incomplete');
        expect(getStripeConnectState({ account_id: 'acct_123', onboarding_complete: true })).toBe('connected');
    });

    it('resolves the restaurant business country code from supported profile shapes', () => {
        expect(getRestaurantBusinessCountryCode({ country: { code: 'ci' } })).toBe('CI');
        expect(getRestaurantBusinessCountryCode({ country: 'tg' })).toBe('TG');
        expect(getRestaurantBusinessCountryCode({ Country_code: 'fr' })).toBe('FR');
        expect(getRestaurantBusinessCountryCode({})).toBe('');
    });
});
