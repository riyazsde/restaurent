const CUSTOMER_NAME_FIELDS = [
    'Name',
    'name',
    'Customer_Name',
    'customer_name',
    'Full_Name',
    'full_name'
];

const CUSTOMER_RELATIONS = [
    'Customer',
    'Customer_id',
    'customer',
    'customer_id'
];

const getNameFromCustomer = (customer) => {
    if (!customer || typeof customer !== 'object') return null;

    for (const field of CUSTOMER_NAME_FIELDS) {
        const name = customer[field];
        if (typeof name === 'string' && name.trim()) return name.trim();
    }

    for (const relation of CUSTOMER_RELATIONS) {
        const name = getNameFromCustomer(customer[relation]);
        if (name) return name;
    }

    return null;
};

const isPlaceholderCustomerLabel = (label) => {
    if (typeof label !== 'string') return true;
    const normalized = label.toLowerCase().replace(/[^a-z]/g, '');
    return !normalized || [
        'na',
        'nd',
        'clientna',
        'clientnd',
        'notavailable',
        'unknown'
    ].includes(normalized);
};

export const getInvoiceCustomerName = (invoice) => {
    const customerSources = [
        invoice?.order?.Customer,
        invoice?.order?.Customer_id,
        invoice?.order?.customer,
        invoice?.order?.customer_id,
        invoice?.Order_id?.Customer,
        invoice?.Order_id?.Customer_id,
        invoice?.Order_id?.customer,
        invoice?.Order_id?.customer_id,
        invoice?.Customer,
        invoice?.Customer_id,
        invoice?.customer,
        invoice?.customer_id
    ];

    for (const customer of customerSources) {
        const name = getNameFromCustomer(customer);
        if (name) return name;
    }

    const directNameFields = [
        invoice?.order?.Customer_name,
        invoice?.order?.Customer_Name,
        invoice?.Order_id?.Customer_name,
        invoice?.Order_id?.Customer_Name,
        invoice?.Customer_name,
        invoice?.Customer_Name,
        invoice?.customer_name,
        invoice?.customerName
    ];

    return directNameFields.find((name) =>
        typeof name === 'string'
        && name.trim()
        && !isPlaceholderCustomerLabel(name)
    )?.trim() || null;
};

export const getInvoiceOrderId = (invoice) => {
    const orderReference = invoice?.Order_id;
    const relatedOrderId = orderReference && typeof orderReference === 'object'
        ? orderReference.POS_Order_id ?? orderReference.Order_id ?? orderReference.id
        : orderReference;

    return invoice?.POS_Order_id
        ?? invoice?.order?.POS_Order_id
        ?? relatedOrderId
        ?? invoice?.order_id
        ?? null;
};

export const isPlaceholderInvoiceCustomerLabel = isPlaceholderCustomerLabel;
