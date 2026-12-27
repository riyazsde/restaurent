const normalizeLabel = (value) => String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, ' ');

export const getInvoiceTotal = (invoice) => (
    invoice?.Total
    ?? invoice?.total_price
    ?? invoice?.total
    ?? invoice?.order?.Total
    ?? invoice?.Order_id?.Total
    ?? invoice?.Grand_Total
    ?? 0
);

export const getInvoicePaymentReference = (invoice) => (
    invoice?.payment_reference
    ?? invoice?.paymentReference
    ?? invoice?.Payment_Reference
    ?? invoice?.order?.payment_reference
    ?? invoice?.order?.Payment_Reference
    ?? invoice?.Order_id?.payment_reference
    ?? invoice?.Order_id?.Payment_Reference
    ?? null
);

export const getLocalizedDiningOption = (value, t) => {
    const normalized = normalizeLabel(value);
    const translationKeys = {
        'dine in': ['diningOptions.dineIn', 'Dine in'],
        dinein: ['diningOptions.dineIn', 'Dine in'],
        takeaway: ['diningOptions.takeaway', 'Take away'],
        'take away': ['diningOptions.takeaway', 'Take away'],
        delivery: ['diningOptions.delivery', 'Delivery']
    };
    const translation = translationKeys[normalized];
    return translation ? t(translation[0], translation[1]) : value;
};

export const getLocalizedPaymentStatus = (value, t) => {
    const normalized = normalizeLabel(value);
    const translationKeys = {
        success: ['table.success', 'Success'],
        successful: ['table.success', 'Success'],
        paid: ['table.paid', 'Paid'],
        unpaid: ['table.unpaid', 'Unpaid'],
        pending: ['table.pending', 'Pending'],
        failed: ['table.failed', 'Failed'],
        cancelled: ['table.cancelled', 'Cancelled'],
        canceled: ['table.cancelled', 'Cancelled']
    };
    const translation = translationKeys[normalized];
    return translation ? t(translation[0], translation[1]) : value;
};
