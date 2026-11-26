import {
    getConfiguredMobileMoneyProviders,
    getMobileMoneyAccountId,
    getMobileMoneyProviderConfig,
    getMobileMoneyProviderStatus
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
});
