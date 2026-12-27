import React, { useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { FiX, FiPrinter, FiCreditCard } from 'react-icons/fi';
import { formatCurrency, getCurrencyFractionDigits } from '../../utils/currencyUtils';
import { useMenuItems } from '../../hooks/queries/useMenuItems';
import {
    getOrderItemSnapshotUnitPrice,
    resolveOrderSubtotal
} from '../Orders/orderTotals';
import {
    getInvoiceCustomerName,
    isPlaceholderInvoiceCustomerLabel
} from './invoiceCustomer';
import { formatInvoiceDate } from './invoiceDate';
import {
    getInvoicePaymentReference,
    getInvoiceTotal,
    getLocalizedDiningOption,
    getLocalizedPaymentStatus
} from './invoiceDisplayUtils';

const InvoiceViewModal = ({
    isOpen,
    onClose,
    invoice,
    currency,
    restaurantData,
    onPrint,
    isPrinting = false,
    onTakePayment,
    isTakingPayment = false
}) => {
    const { t, i18n } = useTranslation('invoice');
    const receiptRef = useRef(null);
    const { getMenuItems } = useMenuItems();
    const catalogItems = useMemo(() => {
        const response = getMenuItems?.data;
        return Array.isArray(response) ? response : [];
    }, [getMenuItems?.data]);
    const catalogById = useMemo(() => new Map(
        catalogItems
            .map(item => [String(item.item_id ?? item.id ?? item.Item_id), item])
            .filter(([id]) => id && id !== 'undefined')
    ), [catalogItems]);

    if (!isOpen || !invoice) return null;

    const raw = invoice.rawItem || invoice;
    const invId = invoice.invoiceId || raw.Invoices_id || raw.invoice_id || raw.id || 'N/A';
    const orderId = raw.POS_Order_id || raw.order?.POS_Order_id || raw.order_id || invoice.tokens || 'N/A';
    const rawDate = raw.Date || raw.date || raw.invoice_date || raw.CreateAt || invoice.date || new Date().toISOString();
    const formattedDate = formatInvoiceDate(rawDate, i18n?.resolvedLanguage || i18n?.language);

    const storeName = restaurantData?.store_name || restaurantData?.Name || 'Restaurant Clement';
    const storeAddress = restaurantData?.address || restaurantData?.Store_address || '';
    const storePhone = restaurantData?.phone_number || restaurantData?.phone || '';

    const savedCustomerName = getInvoiceCustomerName(raw) || getInvoiceCustomerName(invoice);
    const customerLabel = invoice.customerType;
    const customerName = savedCustomerName
        || (isPlaceholderInvoiceCustomerLabel(customerLabel) ? null : customerLabel)
        || t('modal.walkInGuest', 'Walk-in Guest');
    const customerPhone =
        raw.order?.Customer?.phone
        || raw.order?.Customer?.Phone
        || raw.order?.Customer_id?.phone
        || raw.Order_id?.Customer_id?.phone
        || raw.Customer?.phone
        || raw.Customer_id?.phone
        || '';
    const diningOption = getLocalizedDiningOption(
        invoice.deliveryType || raw.Delivery_Type || raw.Dining_Option || raw.order?.Dining_Option || 'Dine in',
        t
    );
    const tableInfo = invoice.table || raw.Table?.Table_name || raw.Table_name || (raw.Table_id ? `Table ${raw.Table_id}` : t('na', 'N/A'));
    const paymentStatus = raw.payment_status || raw.order?.payment_status || t('table.unpaid', 'Unpaid');
    const localizedPaymentStatus = getLocalizedPaymentStatus(paymentStatus, t);
    const isPaid = ['paid', 'success', 'successful', 'completed'].includes(String(paymentStatus).trim().toLowerCase());
    const paymentMethod = raw.payment_method || raw.order?.payment_method || t('na', 'N/A');
    const paymentReference = getInvoicePaymentReference(raw) || getInvoicePaymentReference(invoice);

    // Extract items list
    const itemsList = [
        raw.items,
        raw.order?.items,
        raw.order?.order_items,
        raw.Order_id?.items,
        raw.Order_id?.order_items,
        raw.order_items
    ].find(items => Array.isArray(items) && items.length > 0) || [];

    const rawSubtotal = raw.SubTotal ?? raw.subtotal ?? raw.order?.SubTotal ?? 0;
    const rawTax = raw.Tax ?? raw.tax ?? raw.order?.Tax ?? 0;
    const rawDiscount = raw.Discount ?? raw.discount ?? raw.order?.Discount ?? 0;
    const taxBreakdown = [
        raw.Tax_Breakdown,
        raw.tax_breakdown,
        raw.order?.Tax_Breakdown,
        raw.order?.tax_breakdown,
        invoice.Tax_Breakdown,
        invoice.tax_breakdown
    ].find(Array.isArray);
    const rawServiceCharge = raw.Service_Charge ?? raw.serviceCharge ?? raw.service_charge ?? 0;
    const rawTotal = getInvoiceTotal(raw);
    const billingOrder = {
        ...raw.order,
        ...raw,
        items: itemsList,
        SubTotal: rawSubtotal,
        Tax: rawTax,
        Discount: rawDiscount,
        Total: rawTotal
    };
    const displayedSubtotal = resolveOrderSubtotal(billingOrder);
    const displayedTotal = rawTotal;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm print:p-0 print:bg-white print:static print:z-auto">
            <style>{`
                @media print {
                    body * {
                        visibility: hidden;
                    }
                    #invoice-printable-area, #invoice-printable-area * {
                        visibility: visible;
                    }
                    #invoice-printable-area {
                        position: fixed;
                        left: 0;
                        top: 0;
                        width: 100%;
                        margin: 0;
                        padding: 16px;
                        background: white;
                    }
                }
            `}</style>
            <div className="relative bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh] print:max-h-none print:shadow-none print:rounded-none">
                {/* Header Banner - hidden in print */}
                <div className="px-6 py-5 bg-gradient-to-r from-[#701A75] via-[#8E1C58] to-[#BD1B2F] text-white flex justify-between items-center print:hidden">
                    <div>
                        <h3 className="text-xl font-bold">{t('modal.title', 'Invoice Details')}</h3>
                        <p className="text-xs text-white/80">{t('table.invoiceId', 'Invoice ID')}: #{invId}</p>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                    >
                        <FiX className="w-5 h-5" />
                    </button>
                </div>

                {/* Printable Receipt Body */}
                <div id="invoice-printable-area" ref={receiptRef} className="p-6 overflow-y-auto flex-1 font-[Poppins] space-y-5 print:p-8">
                    {/* Store Title Section */}
                    <div className="text-center border-b border-dashed border-gray-300 pb-4">
                        <h2 className="text-xl font-bold text-gray-900 uppercase tracking-wider">{storeName}</h2>
                        {storeAddress && <p className="text-xs text-gray-500 mt-1">{storeAddress}</p>}
                        {storePhone && <p className="text-xs text-gray-500">{storePhone}</p>}
                        <div className="inline-block mt-2 px-3 py-1 bg-purple-50 text-[#8200DB] rounded-full text-xs font-semibold">
                            {t('modal.officialReceipt', 'Official Invoice Receipt')}
                        </div>
                    </div>

                    {/* Metadata Grid */}
                    <div className="grid grid-cols-2 gap-3 text-xs bg-gray-50 p-3.5 rounded-xl border border-gray-100">
                        <div>
                            <span className="text-gray-500 block">{t('table.invoiceId', 'Invoice ID')}</span>
                            <span className="font-bold text-gray-800">#{invId}</span>
                        </div>
                        <div>
                            <span className="text-gray-500 block">{t('table.orderId', 'Order ID')}</span>
                            <span className="font-bold text-gray-800">#{orderId}</span>
                        </div>
                        <div>
                            <span className="text-gray-500 block">{t('table.date', 'Date & Time')}</span>
                            <span className="font-medium text-gray-800">{formattedDate}</span>
                            <span className="text-[10px] text-gray-500 block">{t('table.localTime', 'Device local time')}</span>
                        </div>
                        <div>
                            <span className="text-gray-500 block">{t('table.deliveryType', 'Delivery / Dining')}</span>
                            <span className="font-medium text-gray-800">{diningOption}</span>
                        </div>
                        <div>
                            <span className="text-gray-500 block">{t('modal.customer', 'Customer')}</span>
                            <span className="font-medium text-gray-800">{customerName}</span>
                            {customerPhone && <span className="text-gray-400 block text-[10px]">{customerPhone}</span>}
                        </div>
                        <div>
                            <span className="text-gray-500 block">{t('table.table', 'Table')}</span>
                            <span className="font-medium text-gray-800">{tableInfo}</span>
                        </div>
                    </div>

                    {/* Items Section */}
                    <div>
                        <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 border-b border-gray-200 pb-1">
                            {t('modal.orderedItems', 'Ordered Items')}
                        </h4>
                        {itemsList.length === 0 ? (
                            <p className="text-xs text-gray-400 italic py-2 text-center">{t('modal.noItems', 'Order item details summarized in total')}</p>
                        ) : (
                            <div className="space-y-2">
                                {itemsList.map((it, idx) => {
                                    const rawDetails = it.Item || it.itemDetails || it;
                                    const qty = Number(it.item_Quentry ?? it.quantity ?? 1);
                                    const catalogItem = catalogById.get(String(it.item_id ?? it.Item_id ?? rawDetails.item_id ?? rawDetails.id));
                                    const name = it.item_name_snapshot || it.sale_item_name || it.item_name || it['item-name'] || it.Title || it.Name ||
                                        rawDetails['item-name'] || rawDetails.item_name || rawDetails.Title ||
                                        rawDetails.Name || rawDetails.name ||
                                        catalogItem?.['item-name'] || catalogItem?.item_name || catalogItem?.Title ||
                                        `Item #${it.item_id || rawDetails.item_id || idx + 1}`;
                                    const readAmount = (...values) => {
                                        const value = values.find(candidate => candidate !== null && candidate !== undefined && candidate !== '');
                                        const amount = Number(value);
                                        return Number.isFinite(amount) ? { amount, found: value !== undefined } : { amount: 0, found: false };
                                    };
                                    const basePrice = readAmount(it.item_price, it.itemPrice, rawDetails.item_price, rawDetails.itemPrice);
                                    const variantPrice = readAmount(
                                        it.variant_price,
                                        it.variantPrice,
                                        it.Variant?.Item_prices,
                                        it.Variant?.prices,
                                        it.item_Variants_id?.Item_prices,
                                        it.item_Variants_id?.prices,
                                        it.variantDetails?.Item_prices,
                                        it.variantDetails?.prices
                                    );
                                    const addonPrice = readAmount(
                                        it.addon_price,
                                        it.addonPrice,
                                        it.Addon?.Item_prices,
                                        it.Addon?.prices,
                                        it.item_Addons_id?.Item_prices,
                                        it.item_Addons_id?.prices,
                                        it.addonDetails?.Item_prices,
                                        it.addonDetails?.prices
                                    );
                                    const savedUnitPrice = readAmount(it.unit_price, it.unitPrice, it.price);
                                    const snapshotUnitPrice = getOrderItemSnapshotUnitPrice(it);
                                    const catalogUnitPrice = readAmount(
                                        rawDetails.Price,
                                        rawDetails['item-price'],
                                        rawDetails.prices,
                                        rawDetails.price,
                                        catalogItem?.Price,
                                        catalogItem?.['item-price'],
                                        catalogItem?.prices,
                                        catalogItem?.price
                                    );
                                    const unitPrice = snapshotUnitPrice !== null
                                        ? { amount: snapshotUnitPrice, found: true }
                                        : savedUnitPrice.found
                                            ? savedUnitPrice
                                        : basePrice.found
                                            ? { amount: basePrice.amount + variantPrice.amount + addonPrice.amount, found: true }
                                            : catalogUnitPrice;
                                    const savedLineTotal = readAmount(it.line_total, it.lineTotal, it.total_price, it.Total_price);
                                    const lineTotal = snapshotUnitPrice !== null
                                        ? { amount: snapshotUnitPrice * qty, found: true }
                                        : savedLineTotal.found
                                            ? savedLineTotal
                                        : unitPrice.found
                                            ? { amount: unitPrice.amount * qty, found: true }
                                            : { amount: 0, found: false };
                                    const variant = it.variant_name_snapshot || it.sale_variant_name || it.variant_name || it.variantName || it.Variant?.Variants ||
                                        it.item_Variants_id?.Variants || it.variantDetails?.Variants;
                                    const addons = it.addon_names_snapshot || it.sale_addon_names || it.addon_names || it.addonNames || it.Addons?.map?.(addon => addon.Addons).filter(Boolean).join(', ');

                                    return (
                                        <div key={idx} className="flex justify-between items-center text-xs py-1 border-b border-gray-100 last:border-b-0">
                                            <div className="flex-1 pr-2">
                                                <div>
                                                    <span className="font-semibold text-gray-800">{qty} × </span>
                                                    <span className="text-gray-700">{name}</span>
                                                    {it.item_size && <span className="text-gray-400 text-[10px] ml-1">({it.item_size})</span>}
                                                </div>
                                                {variant && <div className="text-gray-500 text-[10px]">{t('modal.variant', 'Variant')}: {variant}</div>}
                                                {addons && <div className="text-gray-500 text-[10px]">{t('modal.addons', 'Add-ons')}: {addons}</div>}
                                                <div className="text-gray-500 text-[10px]">
                                                    {t('modal.unitPrice', 'Unit price')}: {unitPrice.found ? formatCurrency(unitPrice.amount, currency) : '-'}
                                                </div>
                                            </div>
                                            <span className="font-semibold text-gray-800 shrink-0">
                                                {t('modal.lineTotal', 'Line total')}: {lineTotal.found ? formatCurrency(lineTotal.amount, currency) : '-'}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Financial Summary */}
                    <div className="border-t-2 border-dashed border-gray-300 pt-3 space-y-1.5 text-xs">
                        <div className="flex justify-between text-gray-600">
                            <span>{t('table.subtotal', 'Subtotal')}</span>
                            <span className="font-medium">{formatCurrency(displayedSubtotal, currency)}</span>
                        </div>
                        <div className="flex justify-between text-gray-600">
                            <span>{t('table.tax', 'Tax')}</span>
                            <span className="font-medium">{formatCurrency(rawTax, currency)}</span>
                        </div>
                        {taxBreakdown?.length ? (
                            <div className="space-y-2 border-t border-gray-100 pt-2">
                                {taxBreakdown.map((tax, index) => {
                                    const title = tax.title || tax.Tax_name || tax.tax_name || t('taxDetails.unnamedTax', 'Tax');
                                    const rate = tax.rate ?? tax.Rate ?? tax.percentage ?? 0;
                                    const basis = tax.taxableBasis ?? tax.taxable_basis;
                                    const taxAmount = tax.taxAmount ?? tax.tax_amount ?? 0;
                                    const type = String(tax.type || tax.Type || 'Exclusive').toLowerCase();
                                    return (
                                        <div key={tax.id || `${title}-${rate}-${index}`} className="text-[10px] text-gray-500">
                                            <div className="flex justify-between">
                                                <span>{t('taxDetails.namedRate', {
                                                    name: title,
                                                    rate,
                                                    defaultValue: '{{name}} ({{rate}}%)'
                                                })}</span>
                                                <span>{formatCurrency(taxAmount, currency)}</span>
                                            </div>
                                            {basis !== undefined && (
                                                <p>{t('taxDetails.basis', {
                                                    amount: formatCurrency(basis, currency),
                                                    defaultValue: 'Taxable basis: {{amount}}'
                                                })}</p>
                                            )}
                                            <p>{t(
                                                type === 'inclusive' ? 'taxDetails.inclusive' : 'taxDetails.exclusive',
                                                type === 'inclusive' ? 'Tax included in item prices' : 'Tax added to item prices'
                                            )}</p>
                                        </div>
                                    );
                                })}
                                <p className="text-[10px] text-gray-500">
                                    {t('taxDetails.discountTreatment', 'Applied discounts are calculated by the server from subtotal and tax. Item-limited coupons use eligible items. Historical invoices are not recalculated.')}
                                </p>
                                <p className="text-[10px] text-gray-500">
                                    {t('taxDetails.rounding', {
                                        digits: getCurrencyFractionDigits(currency),
                                        defaultValue: 'Tax rounded to {{digits}} decimal places in the store currency.'
                                    })}
                                </p>
                            </div>
                        ) : (
                            <p className="text-[10px] text-gray-500">
                                {t('taxDetails.unavailable', 'Tax rate and taxable basis were not stored for this invoice. No historical recalculation was performed.')}
                            </p>
                        )}
                        {Number(rawServiceCharge) > 0 && (
                            <div className="flex justify-between text-gray-600">
                                <span>{t('table.serviceCharge', 'Service Charge')}</span>
                                <span className="font-medium">{formatCurrency(rawServiceCharge, currency)}</span>
                            </div>
                        )}
                        {Number(rawDiscount) > 0 && (
                            <div className="flex justify-between text-gray-700">
                                <span>{t('table.discount', 'Discount')}</span>
                                <span className="font-medium">-{formatCurrency(rawDiscount, currency)}</span>
                            </div>
                        )}
                        <div className="flex justify-between text-sm font-bold text-gray-900 border-t border-gray-200 pt-2 mt-1">
                            <span>{t('table.total', 'Total Amount')}</span>
                            <span className="text-base text-[#8200DB]">{formatCurrency(displayedTotal, currency)}</span>
                        </div>
                    </div>

                    {/* Payment Info */}
                    <div className="flex justify-between items-center text-xs bg-gray-50 px-3 py-2 rounded-lg border border-gray-100">
                        <div>
                            <span className="text-gray-500 mr-1">{t('table.paymentMethod', 'Payment')}:</span>
                            <span className="font-semibold text-gray-800 capitalize">{paymentMethod}</span>
                        </div>
                        <div>
                            <span className="text-gray-500 mr-1">{t('table.paymentStatus', 'Status')}:</span>
                            <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                                isPaid ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                            }`}>
                                {localizedPaymentStatus}
                            </span>
                        </div>
                    </div>
                    {paymentReference && (
                        <div className="text-xs bg-gray-50 px-3 py-2 rounded-lg border border-gray-100">
                            <span className="text-gray-500 mr-1">{t('table.paymentReference', 'Payment reference')}:</span>
                            <span className="font-semibold text-gray-800">{paymentReference}</span>
                        </div>
                    )}

                    {/* Footer Thank You */}
                    <div className="text-center text-gray-400 text-[11px] pt-2">
                        <p>{t('modal.thankYou', 'Thank you for your visit!')}</p>
                    </div>
                </div>

                {/* Modal Action Buttons - hidden in print */}
                <div className="p-4 bg-gray-50 border-t border-gray-200 flex flex-wrap gap-3 print:hidden">
                    <button
                        type="button"
                        onClick={onClose}
                        className="min-w-[96px] flex-1 py-2.5 border border-gray-300 rounded-xl text-xs font-semibold text-gray-700 hover:bg-gray-100 transition-colors"
                    >
                        {t('actions.close', 'Close')}
                    </button>
                    {!isPaid && onTakePayment && (
                        <button
                            type="button"
                            onClick={onTakePayment}
                            disabled={isTakingPayment}
                            className="min-w-[130px] flex-[1.4] py-2.5 bg-[#701A75] text-white rounded-xl text-xs font-semibold hover:bg-[#5f1763] transition-colors flex items-center justify-center gap-1.5 shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            <FiCreditCard className="w-4 h-4" />
                            <span>{isTakingPayment
                                ? t('actions.startingPayment', 'Starting payment...')
                                : t('actions.takePayment', 'Take Payment')}</span>
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => onPrint(invoice)}
                        disabled={isPrinting}
                        className="min-w-[110px] flex-1 py-2.5 bg-gradient-to-r from-[#701A75] via-[#8E1C58] to-[#BD1B2F] text-white rounded-xl text-xs font-semibold hover:opacity-95 transition-opacity flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50"
                    >
                        <FiPrinter className="w-4 h-4" />
                        <span>{isPrinting ? t('actions.printing', 'Printing...') : t('actions.print', 'Print Receipt')}</span>
                    </button>
                </div>
            </div>
        </div>
    );
};

export default InvoiceViewModal;
