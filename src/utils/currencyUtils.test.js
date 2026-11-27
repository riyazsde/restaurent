import i18n from '../i18n/config';
import {
    formatCurrency,
    formatNumber,
    formatPercentage,
    resolveCurrencySymbol,
    roundCurrencyAmount
} from './currencyUtils';

describe('currency formatting', () => {
    afterEach(async () => {
        await i18n.changeLanguage('fr');
    });

    it.each(['fr', 'en'])('keeps XOF as XOF when the UI language is %s', async (language) => {
        await i18n.changeLanguage(language);

        expect(resolveCurrencySymbol('XOF')).toBe('XOF');
        expect(formatCurrency(51683.27, 'XOF')).toBe(
            language === 'fr' ? '51 683 XOF' : '51,683 XOF'
        );
    });

    it('does not replace configured currency codes with dollar symbols', () => {
        expect(formatCurrency(16, 'ZAR')).toBe('16,00 ZAR');
        expect(formatCurrency(16, 'USD')).toBe('16,00 USD');
    });

    it('does not infer a currency when none is configured', () => {
        expect(formatCurrency(16)).toBe('16,00');
    });

    it('formats zero, grouped, fractional, and negative amounts without changing their values', async () => {
        await i18n.changeLanguage('fr');
        const amount = 6981.15;

        expect(formatCurrency(0, 'XOF')).toBe('0 XOF');
        expect(formatCurrency(1234, 'XOF')).toBe('1 234 XOF');
        expect(formatCurrency(amount, 'XOF', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })).toBe('6 981,15 XOF');
        expect(formatCurrency(-1234.5, 'USD')).toBe('-1 234,50 USD');
        expect(amount).toBe(6981.15);
    });

    it('formats numbers and percentages using the active UI locale', async () => {
        await i18n.changeLanguage('fr');
        expect(formatNumber(6981.15)).toBe('6 981,15');
        expect(formatPercentage(16.5, { maximumFractionDigits: 1 })).toBe('16,5 %');

        await i18n.changeLanguage('en');
        expect(formatNumber(6981.15)).toBe('6,981.15');
        expect(formatPercentage(16.5, { maximumFractionDigits: 1 })).toBe('16.5%');
    });

    it('keeps XOF whole-unit precision while formatting amounts in English', async () => {
        await i18n.changeLanguage('en');
        expect(formatCurrency(51683.27, 'XOF')).toBe('51,683 XOF');
    });

    it('removes binary floating-point residue when rounding currency amounts', () => {
        expect(roundCurrencyAmount(40.800000000000004, 'XOF')).toBe(41);
        expect(formatCurrency(40.800000000000004, 'XOF')).toBe('41 XOF');
    });

    it('rounds fractional-cent edge cases consistently', () => {
        expect(formatCurrency(1.005, 'USD')).toBe('1,01 USD');
        expect(formatCurrency(-1.005, 'USD')).toBe('-1,01 USD');
    });
});
