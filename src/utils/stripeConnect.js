export const getStripeConnectState = (status) => {
    const isComplete = status?.onboarding_complete === true
        || String(status?.onboarding_complete).toLowerCase() === 'true';
    if (isComplete) return 'connected';

    const accountId = status?.account_id;
    return accountId !== null && accountId !== undefined && String(accountId).trim()
        ? 'incomplete'
        : 'notConnected';
};

export const getRestaurantBusinessCountryCode = (restaurant) => {
    const country = restaurant?.country;
    const countryCode = [
        typeof country === 'string' ? country : '',
        country?.code,
        country?.country_code,
        restaurant?.country_code,
        restaurant?.Country_code
    ].find((value) => typeof value === 'string' && value.trim());

    return countryCode ? countryCode.trim().toUpperCase() : '';
};

export const getStripeConnectErrorMessage = (error, fallback) => {
    const responseData = error?.response?.data;
    const candidates = [
        responseData?.data?.message,
        responseData?.data?.error?.message,
        responseData?.message,
        responseData?.error?.message,
        responseData?.error,
        error?.data?.message,
        error?.message
    ];
    return candidates.find((message) => typeof message === 'string' && message.trim())?.trim() || fallback;
};
