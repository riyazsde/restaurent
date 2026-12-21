import { isCountryActive } from './countryUtils';

export const MOBILE_MONEY_PROVIDERS = [
    'MTN_MOMO',
    'ORANGE_MONEY',
    'MOOV_MONEY',
    'WAVE'
];

const getProviderName = (config) =>
    String(config?.provider || config?.Provider || '').trim().toUpperCase();

export const isMobileMoneyGatewayEnabled = (config) => (
    config?.enabled === true
    || config?.enabled === 1
    || ['true', '1'].includes(String(config?.enabled).toLowerCase())
);

export const getEnabledMobileMoneyGatewayConfigs = (configs, environment) => (
    (Array.isArray(configs) ? configs : []).filter((config) => (
        isMobileMoneyGatewayEnabled(config)
        && String(config?.environment || '').trim().toLowerCase() === String(environment || '').trim().toLowerCase()
    ))
);

export const getMobileMoneyGatewayCountries = (configs) => (
    [...new Set((Array.isArray(configs) ? configs : [])
        .map((config) => String(config?.country || config?.country_code || '').trim().toUpperCase())
        .filter(Boolean))]
);

export const getMobileMoneyCountryOptions = (countries, gatewayConfigs) => {
    const optionsByCode = new Map();

    (Array.isArray(countries) ? countries : []).forEach((country) => {
        if (!isCountryActive(country)) return;
        const code = String(
            country?.code ||
            country?.country_code ||
            country?.Country_code ||
            ''
        ).trim().toUpperCase();
        if (!code) return;

        optionsByCode.set(code, {
            code,
            label: String(country?.Country_name || country?.name || code).trim()
        });
    });

    getMobileMoneyGatewayCountries(gatewayConfigs).forEach((code) => {
        if (!optionsByCode.has(code)) optionsByCode.set(code, { code, label: code });
    });

    return [...optionsByCode.values()].sort((first, second) =>
        first.label.localeCompare(second.label)
    );
};

export const getMobileMoneyGatewayConfigsForCountry = (configs, country) => (
    (Array.isArray(configs) ? configs : []).filter((config) => (
        String(config?.country || config?.country_code || '').trim().toUpperCase()
        === String(country || '').trim().toUpperCase()
    ))
);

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

export const getMobileMoneyGatewayKey = ({
    restaurantId = '',
    country = '',
    provider = '',
    environment = ''
}) => [
    String(restaurantId || 'authenticated-session').trim(),
    String(country || '').trim().toUpperCase(),
    String(provider || '').trim().toLowerCase(),
    String(environment || '').trim().toLowerCase()
].join('/');

export const isMobileMoneyCheckVerified = (response) => {
    const body = response?.data ?? response;
    const data = body?.data ?? body;
    return body?.success === true && data?.authenticated === true;
};

export const isMobileMoneyGatewayEnabledResponse = (response) => {
    const body = response?.data ?? response;
    const data = body?.data ?? body;
    return body?.success === true && data?.enabled === true;
};
