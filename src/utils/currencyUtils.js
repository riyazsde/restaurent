/**
 * Currency Formatting Utilities
 */

/**
 * Returns the configured currency without deriving or replacing it from the UI language.
 * @param {string} currency - Raw currency string from store profile
 * @returns {string} Configured currency code or symbol
 */
export const resolveCurrencySymbol = (currency) => {
    if (currency === undefined || currency === null) return '';
    return String(currency).trim();
}

export const getCurrencyFractionDigits = (currency) => {
    const resolved = resolveCurrencySymbol(currency);
    if (!/^[A-Za-z]{3}$/.test(resolved)) return 2;

    // XOF is a zero-decimal currency. Keep saved, displayed, and Stripe
    // amounts as whole units rather than fractional currency values.
    if (resolved.toUpperCase() === 'XOF') return 0;

    try {
        return new Intl.NumberFormat(undefined, {
            style: 'currency',
            currency: resolved
        }).resolvedOptions().maximumFractionDigits;
    } catch (error) {
        if (error instanceof RangeError) return 2;
        throw error;
    }
};

export const roundCurrencyAmount = (amount, currency) => {
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount)) return 0;

    const digits = getCurrencyFractionDigits(currency);
    const factor = 10 ** digits;
    const sign = numericAmount < 0 ? -1 : 1;
    return sign * Math.round((Math.abs(numericAmount) + Number.EPSILON) * factor) / factor;
};

/**
 * Formats a numeric amount with the given currency code.
 * @param {number|string} amount - The numeric amount to format
 * @param {string} [currency] - The currency code or symbol
 * @returns {string} Formatted currency string
 */
export const formatCurrency = (amount, currency) => {
    const resolved = resolveCurrencySymbol(currency);
    const digits = getCurrencyFractionDigits(currency);
    const formattedAmount = roundCurrencyAmount(amount, currency).toFixed(digits);

    if (resolved === '$' || resolved === '€' || resolved === '£') {
        return `${resolved}${formattedAmount}`;
    }

    return resolved ? `${formattedAmount} ${resolved}` : formattedAmount;
};

export default formatCurrency;
