export const MOBILE_MONEY_PROVIDERS = [
    'MTN_MOMO',
    'ORANGE_MONEY',
    'MOOV_MONEY',
    'WAVE'
];

const getProviderName = (config) =>
    String(config?.provider || config?.Provider || '').trim().toUpperCase();

export const getMobileMoneyAccountId = (config) => {
    const accountId = config?.merchant_account_id || config?.merchantAccountId || config?.account_id;
    return accountId == null ? '' : String(accountId).trim();
};

export const getMobileMoneyProviderConfig = (configs, provider) =>
    (Array.isArray(configs) ? configs : []).find(
        (config) => getProviderName(config) === String(provider || '').toUpperCase()
    ) || null;

export const getMobileMoneyProviderStatus = (config) => {
    if (!config) return 'unconfigured';
    if (config.enabled === false || String(config.enabled).toLowerCase() === 'false') {
        return 'disabled';
    }
    return getMobileMoneyAccountId(config).trim() ? 'active' : 'unconfigured';
};

export const getConfiguredMobileMoneyProviders = (configs) =>
    MOBILE_MONEY_PROVIDERS.filter((provider) =>
        getMobileMoneyProviderStatus(getMobileMoneyProviderConfig(configs, provider)) === 'active'
    );
