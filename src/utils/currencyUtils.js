import i18n from 'i18next';

/**
 * Currency Formatting Utilities
 */

const getNumberLocale = () => (
    String(i18n.resolvedLanguage || i18n.language || 'en').toLowerCase().startsWith('fr')
        ? 'fr-FR'
        : 'en-US'
);

const normalizeNumberSpacing = (formatted) => formatted.replace(/[\u00a0\u202f]/g, ' ');

export const formatNumber = (value, options = {}) => {
    const formatted = new Intl.NumberFormat(getNumberLocale(), options).format(Number(value));
    return normalizeNumberSpacing(formatted);
};

export const formatPercentage = (value, options = {}) => {
    const percentage = Number(value);
    const formatted = new Intl.NumberFormat(getNumberLocale(), {
        style: 'percent',
        ...options
    }).format(percentage / 100);
    return normalizeNumberSpacing(formatted);
};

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
export const formatCurrency = (amount, currency, options = {}) => {
    const resolved = resolveCurrencySymbol(currency);
    const digits = getCurrencyFractionDigits(currency);
    const numericAmount = Number(amount);
    const formattedAmount = formatNumber(Number.isFinite(numericAmount) ? numericAmount : 0, {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
        ...options
    });

    if (resolved === '$' || resolved === '€' || resolved === '£') {
        return `${resolved}${formattedAmount}`;
    }

    return resolved ? `${formattedAmount} ${resolved}` : formattedAmount;
};

export default formatCurrency;
