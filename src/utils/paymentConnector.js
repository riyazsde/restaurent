const LOCAL_HOST_SUFFIXES = ['.localhost', '.local', '.internal', '.test'];

export const getPublicHttpsOrigin = (value) => {
    const rawValue = String(value || '').trim();
    let url;
    try {
        url = new URL(rawValue);
    } catch (error) {
        return null;
    }

    const authority = rawValue.match(/^https:\/\/([^/?#]+)/i)?.[1] || '';
    const hostname = url.hostname.toLowerCase();
    if (
        url.protocol !== 'https:'
        || !authority
        || authority.includes('@')
        || authority.includes(':')
        || url.pathname !== '/'
        || url.search
        || url.hash
        || url.port
        || hostname === 'localhost'
        || LOCAL_HOST_SUFFIXES.some((suffix) => hostname.endsWith(suffix))
        || !hostname.includes('.')
    ) {
        return null;
    }

    const ipv4 = hostname.split('.').map(Number);
    if (ipv4.length === 4 && ipv4.every((part) => Number.isInteger(part) && part >= 0 && part <= 255)) {
        const [first, second] = ipv4;
        const isPrivateOrLocal =
            first === 0
            || first === 10
            || first === 127
            || (first === 169 && second === 254)
            || (first === 172 && second >= 16 && second <= 31)
            || (first === 192 && second === 168)
            || (first === 100 && second >= 64 && second <= 127);
        if (isPrivateOrLocal) return null;
    }

    return url.origin;
};

export const normalizeGatewayProvider = (provider) => {
    const normalized = String(provider || '').trim().toLowerCase();
    const aliases = {
        mtn_momo: 'mtn',
        orange_money: 'orange',
        moov_money: 'moov'
    };
    return aliases[normalized] || normalized;
};

export const findMatchingGatewayConfig = (configs, { country, provider, environment }) => (
    (Array.isArray(configs) ? configs : []).find((config) => (
        String(config?.country || config?.country_code || '').trim().toUpperCase() === String(country).toUpperCase()
        && normalizeGatewayProvider(config?.provider) === normalizeGatewayProvider(provider)
        && String(config?.environment || '').trim().toLowerCase() === String(environment).toLowerCase()
    )) || null
);
