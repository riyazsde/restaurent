import { IMAGE_BASE_URL } from '../../../services/fileUploadService';
import { roundCurrencyAmount } from '../../../utils/currencyUtils';
import { normalizeDiningOption } from '../../../utils/diningOption';
export { formatCurrency } from '../../../utils/currencyUtils';

/**
 * Resolves full image URL with backend fallback
 */
export const getImageUrl = (imageTail) => {
    if (!imageTail) return '';
    if (imageTail.startsWith('http')) return imageTail;
    return `${IMAGE_BASE_URL}${imageTail}`;
};

/**
 * Formats receipt date and time
 */
export const formatReceiptDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleString('en-US', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
    });
};

/**
 * Standardized phone validation (10 to 15 characters, matching backend validation)
 */
export const validatePhoneNumber = (phone) => {
    const cleanedPhone = phone ? String(phone).trim().replace(/[\s\-()]/g, '') : '';
    const phoneRegex = /^\+?[0-9]+$/;
    
    if (!cleanedPhone) {
        return { 
            isValid: false, 
            errorKey: 'errors.phoneRequired', 
            defaultMsg: 'Phone number is required' 
        };
    }
    
    if (!phoneRegex.test(cleanedPhone) || cleanedPhone.length < 10 || cleanedPhone.length > 15) {
        return { 
            isValid: false, 
            errorKey: 'errors.phoneInvalid', 
            defaultMsg: 'Phone must be between 10 and 15 characters (e.g. +2250102030405 or 0987654321)' 
        };
    }
    
    return { isValid: true, cleanedPhone };
};

export const getVariantOptionId = (variant) => {
    const variantReference = variant?.item_Variants_id;
    if (variantReference && typeof variantReference === 'object') {
        return variantReference.item_Variants_id
            ?? variantReference.Variants_id
            ?? variantReference.id
            ?? null;
    }

    return variantReference ?? variant?.variant_id ?? variant?.Variants_id ?? null;
};

const getOptionName = (...values) => {
    const name = values.find(value => typeof value === 'string' && value.trim());
    return name ? name.trim() : '';
};

export const getVariantName = (variant) => getOptionName(
    variant?.item_Variants_id?.Variants,
    variant?.item_Variants_id?.variant_name,
    variant?.item_Variants_id?.Variant_name,
    variant?.item_Variants_id?.Name,
    variant?.item_Variants_id?.name,
    variant?.item_Variants_id?.item_Variants_id?.Variants,
    variant?.Variants,
    variant?.variant_name,
    variant?.Variant_name,
    variant?.Variant,
    variant?.Name,
    variant?.name,
    variant?.Title,
    variant?.title
);

export const getAddonName = (addon) => getOptionName(
    addon?.item_Addons_id?.Addons,
    addon?.item_Addons_id?.addon_name,
    addon?.item_Addons_id?.Addon_name,
    addon?.item_Addons_id?.Name,
    addon?.item_Addons_id?.name,
    addon?.item_Addons_id?.item_Addons_id?.Addons,
    addon?.Addons,
    addon?.addon_name,
    addon?.Addon_name,
    addon?.Addon,
    addon?.Name,
    addon?.name,
    addon?.Title,
    addon?.title
);

export const getVariantSurcharge = (variant) => {
    const configuredPrice =
        variant?.item_Variants_id?.prices
        ?? variant?.item_Variants_id?.price
        ?? variant?.item_Variants_id?.Item_prices
        ?? variant?.prices
        ?? variant?.price
        ?? variant?.Item_prices
        ?? 0;
    const numericPrice = Number(configuredPrice);
    return Number.isFinite(numericPrice) ? numericPrice : 0;
};

/**
 * Calculates item pricing details including base price, variants, addons, and total
 */
export const calculateItemPrices = (item) => {
    if (!item) {
        return { basePrice: 0, variantPrice: 0, addonPrice: 0, singleItemPrice: 0, totalPrice: 0, quantity: 1 };
    }

    const basePrice = Number(
        item.itemDetails?.Price ??
        item.itemDetails?.['item-price'] ??
        item.itemDetails?.price ??
        item.itemDetails?.prices ??
        item.itemDetails?.Net_Price ??
        item.Price ??
        item['item-price'] ??
        item.price ??
        item.prices ??
        item.Net_Price ??
        0
    );

    let variantPrice = 0;
    if (Array.isArray(item.selectedVariants) && item.selectedVariants.length > 0) {
        variantPrice = item.selectedVariants.reduce((sum, variant) => sum + getVariantSurcharge(variant), 0);
    } else if (item.variantDetails) {
        variantPrice = getVariantSurcharge(item.variantDetails);
    }

    let addonPrice = 0;
    if (Array.isArray(item.selectedAddons) && item.selectedAddons.length > 0) {
        addonPrice = item.selectedAddons.reduce((sum, a) => sum + Number(a.Item_prices || a.price || a.prices || 0), 0);
    } else if (item.addonDetails) {
        const ad = item.addonDetails;
        addonPrice = Number(ad.Item_prices ?? ad.price ?? ad.prices ?? ad.item_Addons_id?.prices ?? 0);
    }

    const singleItemPrice = basePrice + variantPrice + addonPrice;
    const quantity = Number(item.item_Quentry || item.quantity || 1);
    const totalPrice = singleItemPrice * quantity;

    return {
        basePrice,
        variantPrice,
        addonPrice,
        singleItemPrice,
        totalPrice,
        quantity
    };
};

/**
 * Computes subtotal, tax, and grand total for cart
 */
export const calculateCartTotals = (cartItems = [], taxRate = 0, currency) => {
    const rawSubTotal = cartItems.reduce((acc, item) => {
        const { basePrice, variantPrice, addonPrice, quantity } = calculateItemPrices(item);
        const unitPrice = roundCurrencyAmount(basePrice + variantPrice + addonPrice, currency);
        return acc + roundCurrencyAmount(unitPrice * quantity, currency);
    }, 0);

    const rate = Number(taxRate || 0);
    const subTotal = roundCurrencyAmount(rawSubTotal, currency);
    const taxAmount = roundCurrencyAmount(subTotal * (rate / 100), currency);
    const total = roundCurrencyAmount(subTotal + taxAmount, currency);

    return {
        subTotal,
        taxRate: rate,
        taxAmount,
        total
    };
};

/**
 * Validates prerequisites before sending order to kitchen or generating bill
 */
export const validateOrderPrerequisites = ({ cartItems, customer, dining, table, toast }) => {
    if (!cartItems || cartItems.length === 0) {
        if (toast) toast.info('Please add items to cart first');
        return false;
    }
    if (!customer) {
        if (toast) toast.warn('Please select a customer first');
        return false;
    }
    if (!dining) {
        if (toast) toast.warn('Please select a dining option');
        return false;
    }
    if (dining === 'Dine in' && !table) {
        if (toast) toast.warn('Please select a table for Dine in');
        return false;
    }
    return true;
};

export const getPosOrderErrorMessage = (error, t) => {
    const rawFieldErrors = error?.field_errors || error?.data?.field_errors;
    const fieldErrors = rawFieldErrors && typeof rawFieldErrors === 'object'
        ? Object.entries(rawFieldErrors).map(([field, message]) => `${field}: ${message}`)
        : [];
    const validationErrors = Array.isArray(error?.validationErrors)
        ? error.validationErrors.filter(Boolean)
        : [];
    const details = validationErrors.length > 0 ? validationErrors : fieldErrors;
    const status = Number(error?.status) || 0;
    const message = typeof error?.message === 'string' ? error.message.trim() : '';

    if (details.length > 0) {
        return `${t('orderCreateRejected', 'Order could not be created')}: ${details.join('; ')}`;
    }

    if (error?.isValidationError || status === 400 || status === 422 || /validation/i.test(message)) {
        return t(
            'orderValidationHelp',
            'The server rejected the order details. Review the customer, dining option, table, and item or variant selections, then try again.'
        );
    }

    if (status === 0 || status >= 500) {
        return t(
            'orderCreateUnconfirmed',
            'The server response did not confirm whether the order was saved. Check Orders before retrying to avoid creating a duplicate.'
        );
    }

    return message || t('orderError', 'Failed to place order');
};

/**
 * Builds standard POS order payload
 */
export const buildPosOrderPayload = ({
    cartItems = [],
    selectedCustomer,
    diningOption,
    selectedTable,
    restaurantId,
    kitchenId,
    taxAmount = 0,
    posType = 'Food',
    slot,
    currency
}) => {
    const customerId = selectedCustomer?.Customer_id || selectedCustomer?.id;
    const tableId = selectedTable?.table_id?.Table_id || selectedTable?.Table_id || selectedTable?.id;
    const isDineIn = normalizeDiningOption(diningOption) === 'Dine in';

    const items = cartItems.map(item => {
        const { basePrice, variantPrice, addonPrice } = calculateItemPrices(item);
        const quantity = Number(item.item_Quentry) || 1;
        const unitPrice = roundCurrencyAmount(basePrice + variantPrice + addonPrice, currency);
        const itemName = item.itemDetails?.['item-name']
            || item.itemDetails?.item_name
            || item.itemDetails?.Title
            || item.item_name
            || item.name
            || item.Title
            || '';
        const variantName = item.selectedVariants?.map(variant => variant.Variants).filter(Boolean).join(', ')
            || item.variantDetails?.Variants
            || '';
        const addonNames = item.selectedAddons?.map(addon => addon.Addons).filter(Boolean).join(', ')
            || item.addonDetails?.Addons
            || '';
        return {
            item_id: item.item_id,
            item_name: itemName,
            item_name_snapshot: itemName,
            name: itemName,
            item_Quentry: quantity,
            item_Addons_id: item.item_Addons_id || undefined,
            item_Variants_id: item.item_Variants_id || undefined,
            item_status: item.item_status || 'Preparing',
            item_size: item.item_size || item.itemDetails?.['item-size'] || 'Regular',
            variant_name: variantName,
            variant_name_snapshot: variantName,
            addon_names: addonNames,
            addon_names_snapshot: addonNames,
            item_price: Number(basePrice) || 0,
            variant_price: Number(variantPrice) || 0,
            addon_price: Number(addonPrice) || 0,
            unit_price: unitPrice,
            line_total: roundCurrencyAmount(unitPrice * quantity, currency),
            notes: item.notes || ''
        };
    });

    const { subTotal } = calculateCartTotals(cartItems, 0, currency);
    const finalTax = roundCurrencyAmount(Number(taxAmount) || 0, currency);
    const finalTotal = roundCurrencyAmount(subTotal + finalTax, currency);
    const payload = {
        items,
        SubTotal: subTotal,
        Tax: finalTax,
        Total: finalTotal,
        Grand_Total: finalTotal,
        total_amount: finalTotal,
        Dining_Option: diningOption,
        Order_Type: posType,
        Restaurant_id: restaurantId,
        Kitchen_id: kitchenId,
        Status: true
    };

    if (customerId !== undefined && customerId !== null) {
        payload.Customer_id = customerId;
    }

    if (isDineIn && tableId) {
        payload.Table_id = tableId;
    }

    if (isDineIn && slot) {
        payload.Restaurant_slot_id = slot._id;
        payload.Slot_Type = slot.slot_type;
        payload.Slot_Time = slot.time;
    }

    return payload;
};
