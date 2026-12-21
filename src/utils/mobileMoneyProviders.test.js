import {
    getEnabledMobileMoneyGatewayConfigs,
    getConfiguredMobileMoneyProviders,
    getMobileMoneyAccountId,
    getMobileMoneyGatewayConfigsForCountry,
    getMobileMoneyGatewayCountries,
    getMobileMoneyCountryOptions,
    getMobileMoneyProviderConfig,
    getMobileMoneyProviderStatus,
    isMobileMoneyGatewayEnabled,
    getMobileMoneyGatewayKey,
    isMobileMoneyCheckVerified,
    isMobileMoneyGatewayEnabledResponse
} from './mobileMoneyProviders';

describe('mobile money provider configuration', () => {
    it('only treats enabled providers with a merchant account as configured', () => {
        const configs = [
            { provider: 'MTN_MOMO', merchant_account_id: 'mtn-account' },
            { provider: 'ORANGE_MONEY', merchant_account_id: '', enabled: true },
            { provider: 'MOOV_MONEY', merchant_account_id: 'moov-account', enabled: false }
        ];

        expect(getConfiguredMobileMoneyProviders(configs)).toEqual(['MTN_MOMO']);
        expect(getMobileMoneyProviderStatus(getMobileMoneyProviderConfig(configs, 'ORANGE_MONEY')))
            .toBe('unconfigured');
        expect(getMobileMoneyProviderStatus(getMobileMoneyProviderConfig(configs, 'MOOV_MONEY')))
            .toBe('disabled');
    });

    it('accepts provider/account aliases and returns no configured providers when none are ready', () => {
        const config = { Provider: 'wave', account_id: 'wave-account' };

        expect(getMobileMoneyProviderConfig([config], 'WAVE')).toBe(config);
        expect(getMobileMoneyAccountId(config)).toBe('wave-account');
        expect(getConfiguredMobileMoneyProviders([])).toEqual([]);
    });

    it('builds country and provider choices from enabled gateways in the selected environment', () => {
        const configs = [
            { country: 'ci', provider: 'orange', environment: 'live', enabled: true },
            { country: 'CI', provider: 'wave', environment: 'live', enabled: false },
            { country: 'TG', provider: 'mtn', environment: 'test', enabled: true },
            { country: 'TG', provider: 'mtn', environment: 'live', enabled: 'true' }
        ];
        const liveConfigs = getEnabledMobileMoneyGatewayConfigs(configs, 'live');

        expect(liveConfigs).toEqual([configs[0], configs[3]]);
        expect(getMobileMoneyGatewayCountries(liveConfigs)).toEqual(['CI', 'TG']);
        expect(getMobileMoneyGatewayConfigsForCountry(liveConfigs, 'ci')).toEqual([configs[0]]);
        expect(isMobileMoneyGatewayEnabled(configs[1])).toBe(false);
    });

    it('includes active Country Management entries when no gateway is enabled for the environment', () => {
        expect(getMobileMoneyCountryOptions([
            { Country_name: 'USA', code: 'us', Status: true },
            { Country_name: 'Inactive Country', code: 'XX', Status: false },
            { Country_name: 'Missing Code', Status: true }
        ], [])).toEqual([
            { code: 'US', label: 'USA' }
        ]);
    });

    it('keeps gateway verification separate from enabled state', () => {
        const key = getMobileMoneyGatewayKey({
            restaurantId: 18,
            country: 'CI',
            provider: 'mtn',
            environment: 'test'
        });

        expect(key).toBe('18/CI/mtn/test');
        expect(isMobileMoneyCheckVerified({
            data: {
                success: true,
                data: { authenticated: true, enabled: false }
            }
        })).toBe(true);
        expect(isMobileMoneyCheckVerified({
            data: {
                success: false,
                data: { authenticated: true }
            }
        })).toBe(false);
        expect(isMobileMoneyCheckVerified({
            data: { data: { authenticated: true } }
        })).toBe(false);
        expect(isMobileMoneyGatewayEnabledResponse({
            data: {
                success: true,
                data: { enabled: false }
            }
        })).toBe(false);
        expect(isMobileMoneyGatewayEnabledResponse({
            data: {
                success: true,
                data: { enabled: true }
            }
        })).toBe(true);
    });
});
