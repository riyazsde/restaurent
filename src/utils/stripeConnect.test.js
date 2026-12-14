import {
    getRestaurantBusinessCountryCode,
    getStripeConnectErrorDetails,
    getStripeConnectErrorMessage,
    getStripeConnectState
} from './stripeConnect';

describe('Stripe Connect status', () => {
    it('distinguishes unconnected, incomplete, and completed accounts', () => {
        expect(getStripeConnectState({ account_id: null, onboarding_complete: false })).toBe('notConnected');
        expect(getStripeConnectState({ account_id: 'acct_123', onboarding_complete: false })).toBe('incomplete');
        expect(getStripeConnectState({ account_id: 'acct_123', onboarding_complete: true })).toBe('connected');
        expect(getStripeConnectState({ account_id: 'acct_123', onboarding_complete: 'true' })).toBe('incomplete');
    });

    it('resolves the restaurant business country code from supported profile shapes', () => {
        expect(getRestaurantBusinessCountryCode({ country: { code: 'ci' } })).toBe('CI');
        expect(getRestaurantBusinessCountryCode({ country: 'tg' })).toBe('TG');
        expect(getRestaurantBusinessCountryCode({ Country_code: 'fr' })).toBe('FR');
        expect(getRestaurantBusinessCountryCode({})).toBe('');
    });

    it('prefers a nested Stripe API error over the generic request error', () => {
        expect(getStripeConnectErrorMessage({
            response: {
                data: {
                    message: 'Unable to start Stripe onboarding',
                    data: { message: 'Stripe account creation is disabled for this country.' }
                }
            },
            message: 'Request failed with status code 500'
        }, 'Fallback')).toBe('Stripe account creation is disabled for this country.');
    });

    it('uses the fallback when the error has no message', () => {
        expect(getStripeConnectErrorMessage({}, 'Fallback')).toBe('Fallback');
    });

    it('extracts the Stripe Connect error code and support request ID', () => {
        expect(getStripeConnectErrorDetails({
            response: {
                data: {
                    code: 'stripe_connect_not_enabled',
                    stripe_request_id: 'req_123'
                }
            }
        })).toEqual({
            code: 'stripe_connect_not_enabled',
            requestId: 'req_123'
        });
    });

    it('extracts Stripe Connect error details from a nested API response', () => {
        expect(getStripeConnectErrorDetails({
            response: {
                data: {
                    data: {
                        code: 'stripe_connect_not_enabled',
                        stripe_request_id: 'req_456'
                    }
                }
            }
        })).toEqual({
            code: 'stripe_connect_not_enabled',
            requestId: 'req_456'
        });
    });
});
