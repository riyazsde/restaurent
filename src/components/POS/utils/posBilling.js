import { normalizeDiningOption } from '../../../utils/diningOption';

export const getDefaultDiningOption = (restaurant) => {
    const configuredOption =
        restaurant?.default_dining_option ??
        restaurant?.Default_Dining_Option ??
        restaurant?.defaultDiningOption ??
        restaurant?.DefaultDiningOption;

    return typeof configuredOption === 'string' && configuredOption.trim()
        ? normalizeDiningOption(configuredOption.trim())
        : 'Dine in';
};

export const buildGeneratedPosInvoicePreview = ({
    invoiceResponse,
    orderId,
    orderPayload,
    customer,
    tableName,
    walkInLabel,
    noTableLabel,
    createdAt = new Date().toISOString()
}) => {
    const responseData = invoiceResponse?.data;
    const generatedInvoice = responseData?.invoice || responseData || invoiceResponse || {};
    const invoiceDate =
        generatedInvoice.Date ||
        generatedInvoice.date ||
        generatedInvoice.invoice_date ||
        generatedInvoice.CreateAt ||
        createdAt;
    const items = Array.isArray(generatedInvoice.items) && generatedInvoice.items.length
        ? generatedInvoice.items
        : orderPayload.items;
    const customerData = generatedInvoice.Customer || customer || null;
    const diningOption =
        generatedInvoice.Dining_Option ||
        generatedInvoice.Delivery_Type ||
        orderPayload.Dining_Option;
    const savedTable =
        generatedInvoice.Table_name ||
        generatedInvoice.table ||
        (generatedInvoice.Table_id ? `Table ${generatedInvoice.Table_id}` : tableName || noTableLabel);
    const tableId = generatedInvoice.Table_id ?? orderPayload.Table_id;
    const order = {
        ...(generatedInvoice.order || {}),
        POS_Order_id: orderId,
        items,
        SubTotal: generatedInvoice.SubTotal ?? orderPayload.SubTotal,
        Tax: generatedInvoice.Tax ?? orderPayload.Tax,
        Total: generatedInvoice.Total ?? orderPayload.Total,
        Dining_Option: diningOption,
        Customer: customerData,
        ...(tableId !== undefined && tableId !== null ? { Table_id: tableId } : {}),
        payment_status: 'Unpaid'
    };
    const rawItem = {
        ...generatedInvoice,
        Invoices_id:
            generatedInvoice.Invoices_id ??
            generatedInvoice.invoice_id ??
            generatedInvoice.invoiceId ??
            generatedInvoice.id ??
            orderId,
        POS_Order_id: orderId,
        Date: invoiceDate,
        SubTotal: generatedInvoice.SubTotal ?? orderPayload.SubTotal,
        Tax: generatedInvoice.Tax ?? orderPayload.Tax,
        Total: generatedInvoice.Total ?? orderPayload.Total,
        Dining_Option: diningOption,
        Customer: customerData,
        ...(tableId !== undefined && tableId !== null ? { Table_id: tableId } : {}),
        items,
        payment_status: 'Unpaid',
        order
    };

    return {
        invoiceId: rawItem.Invoices_id,
        tokens: orderId,
        date: invoiceDate,
        deliveryType: diningOption,
        table: savedTable,
        customerType: customerData?.Name || walkInLabel,
        rawItem
    };
};
