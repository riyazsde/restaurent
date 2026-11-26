const INVOICE_DATE_OPTIONS = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    timeZoneName: 'short'
};

export const formatInvoiceDate = (value, locale) => {
    if (value === undefined || value === null || value === '') return null;

    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);

    return new Intl.DateTimeFormat(locale, INVOICE_DATE_OPTIONS).format(date);
};
