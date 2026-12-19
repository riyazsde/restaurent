import {
    findMatchingGatewayConfig,
    getPublicHttpsOrigin,
    normalizeGatewayProvider
} from './paymentConnector';

describe('payment connector helpers', () => {
    it('accepts a public HTTPS origin and normalizes its trailing slash', () => {
        expect(getPublicHttpsOrigin('https://connector.example.com/'))
            .toBe('https://connector.example.com');
    });

    it.each([
        'http://connector.example.com',
        'https://connector.example.com/path',
        'https://connector.example.com:443',
        'https://user:password@connector.example.com',
        'https://localhost',
        'https://connector.local',
        'https://192.168.1.20',
        'not a URL'
    ])('rejects invalid connector origins: %s', (origin) => {
        expect(getPublicHttpsOrigin(origin)).toBeNull();
    });

    it('matches a saved gateway by country, normalized provider, and environment', () => {
        const config = {
            country: 'CI',
            provider: 'MTN_MOMO',
            environment: 'test',
            enabled: false
        };
        expect(normalizeGatewayProvider('MTN_MOMO')).toBe('mtn');
        expect(findMatchingGatewayConfig([config], {
            country: 'ci',
            provider: 'mtn',
            environment: 'TEST'
        })).toBe(config);
        expect(findMatchingGatewayConfig([config], {
            country: 'TG',
            provider: 'mtn',
            environment: 'test'
        })).toBeNull();
    });
});
