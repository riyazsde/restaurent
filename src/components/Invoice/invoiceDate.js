import { formatDateTime } from '../../utils/dateUtils';

export const formatInvoiceDate = (value, locale, timeZone) =>
    formatDateTime(value, locale, timeZone);
