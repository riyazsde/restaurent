import { IMAGE_BASE_URL } from '../../../services/fileUploadService';
import { getCurrencyFractionDigits, roundCurrencyAmount } from '../../../utils/currencyUtils';
import { normalizeDiningOption } from '../../../utils/diningOption';
import { getPosTableId } from './tablePickerUtils';
export { formatCurrency } from '../../../utils/currencyUtils';

export const shouldRequireDineInSlot = ({ slots, loading, error }) => (
    loading || error || (Array.isArray(slots) && slots.length > 0)
);

const normalizePosSlotId = (value) => {
    if (value && typeof value === 'object') {
        return value._id ?? value.slot_id ?? value.id ?? value.Table_id ?? null;
    }
    return value ?? null;
};

const normalizePosSlotDate = (value) => {
    const date = String(value ?? '').trim();
    const match = date.match(/^(\d{4}-\d{2}-\d{2})/);
    return match ? match[1] : '';
};

const normalizePosSlotTime = (value) => String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, '')
    .replace(/(^|-)0(?=\d:)/g, '$1');

const isActiveSlotBooking = (booking) => {
    if (booking?.Status === false || booking?.status === false) return false;
    const status = String(
        booking?.Order_Status
            ?? booking?.order_status
            ?? booking?.status
            ?? booking?.Status
            ?? ''
    )
        .trim()
        .toLowerCase();
    return status !== 'cancelled' && status !== 'canceled';
};

const isPosSlotBooked = (slot, bookings, tableId) => {
    const slotId = normalizePosSlotId(slot.slot_id ?? slot._id ?? slot.id);
    const slotDate = normalizePosSlotDate(slot.date);
    const slotTime = normalizePosSlotTime(slot.slots_time ?? slot.time);
    return bookings.some((booking) => {
        if (!isActiveSlotBooking(booking)) return false;

        const bookingSlotId = normalizePosSlotId(
            booking.Restaurant_slot_id
                ?? booking.restaurant_slot_id
                ?? booking.slot_id
                ?? booking.Slot_id
        );
        const bookingDate = normalizePosSlotDate(
            booking.Slot_Date
                ?? booking.slot_date
                ?? booking.Reservation_Date
                ?? booking.reservation_date
                ?? (booking.Reservations_id || booking.Reservations_online !== undefined
                    ? booking.Date_time
                    : '')
        );
        const bookingTableId = normalizePosSlotId(
            booking.Table_id ?? booking.table_id ?? booking.Table?.Table_id
        );
        if (
            tableId != null
            && (bookingTableId == null || String(bookingTableId) !== String(tableId))
        ) return false;
        if (!bookingDate || !slotDate || bookingDate !== slotDate) return false;
        if (slotId != null && bookingSlotId != null && String(slotId) === String(bookingSlotId)) {
            return true;
        }

        const bookingTime = normalizePosSlotTime(
            booking.Slot_Time ?? booking.slot_time ?? booking.slots_time
        );
        return String(bookingTableId ?? '') === String(tableId ?? '')
            && bookingTime !== ''
            && bookingTime === slotTime;
    });
};

export const flattenAvailablePosSlots = (response, bookings = [], tableId = null) => {
    const generatedDays = response?.data?.generated_slots || response?.generated_slots;
    if (!Array.isArray(generatedDays)) return [];
    const activeBookings = Array.isArray(bookings) ? bookings : [];

    return generatedDays.flatMap((day) => (
        (Array.isArray(day?.slots) ? day.slots : [])
            .map((slot) => ({
                ...slot,
                date: slot.date || day.date,
                day: slot.day || day.day
            }))
            .filter((slot) => (
                slot.available === true
                && slot.is_available !== false
                && slot.isFull !== true
                && slot.is_full !== true
                && slot.full !== true
                && !isPosSlotBooked(slot, activeBookings, tableId)
            ))
            .map((slot) => {
                const slotsTime = slot.slots_time
                    || slot.time
                    || [slot.from, slot.to].filter(Boolean).join(' - ');
                return {
                    ...slot,
                    date: day.date,
                    day: day.day,
                    time: slotsTime,
                    slots_time: slotsTime,
                };
            })
    ));
};

export const hasSamePosOrderExceptSlot = (currentOrder, savedOrder) => {
    const omitSlotFields = (payload) => Object.fromEntries(
        Object.entries(payload || {}).filter(([key]) => (
            !['Restaurant_slot_id', 'Slot_Type', 'Slot_Time', 'Slot_Date', 'client_order_id'].includes(key)
        ))
    );

    return JSON.stringify(omitSlotFields(currentOrder)) === JSON.stringify(omitSlotFields(savedOrder));
};

export const buildCashPaymentPayload = (paymentData, tenderedAmount, changeDue) => ({
    ...paymentData,
    amount: Number(tenderedAmount),
    tendered_amount: Number(tenderedAmount),
    change_due: Number(changeDue)
});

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

export const getAddonOptionId = (addon) => {
    const addonReference = addon?.item_Addons_id;
    if (addonReference && typeof addonReference === 'object') {
        return addonReference.item_Addons_id
            ?? addonReference.Addons_id
            ?? addonReference.id
            ?? null;
    }

    return addonReference ?? addon?.addon_id ?? addon?.Addons_id ?? null;
};

export const mergeAddonCatalogDetails = (mappedAddon, catalogAddon, addonId) => ({
    ...mappedAddon,
    item_Addons_id: {
        ...(mappedAddon?.item_Addons_id && typeof mappedAddon.item_Addons_id === 'object'
            ? mappedAddon.item_Addons_id
            : {}),
        ...catalogAddon,
        item_Addons_id: catalogAddon?.item_Addons_id ?? addonId
    }
});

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

export const isTaxSetupActive = (taxSetup) => {
    const status = taxSetup?.Status ?? taxSetup?.status;
    if (status === undefined || status === null) return true;
    if (typeof status === 'boolean') return status;
    if (typeof status === 'number') return status !== 0;
    if (typeof status === 'string') {
        return !['false', 'inactive', 'disabled', '0'].includes(status.trim().toLowerCase());
    }
    return true;
};

export const getPosTaxSetup = (taxSetups = []) => {
    if (!Array.isArray(taxSetups)) return null;
    const activeTaxes = taxSetups.filter(isTaxSetupActive);
    if (activeTaxes.length !== 1) return null;
    const activeTax = activeTaxes[0];

    const rate = Number(
        activeTax.rate ??
        activeTax.Rate ??
        activeTax.tax_rate ??
        activeTax.percentage ??
        activeTax.Percentage ??
        0
    );
    return {
        ...activeTax,
        title: activeTax.title ?? activeTax.Title ?? activeTax.Tax_name ?? activeTax.tax_name ?? activeTax.Name ?? '',
        rate: Number.isFinite(rate) ? rate : 0,
        type: activeTax.type ?? activeTax.Type ?? 'Exclusive'
    };
};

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

export const getAddonSurcharge = (addon) => {
    const linkedAddonPrice = (value, seen = new Set()) => {
        if (Array.isArray(value)) {
            for (const linkedValue of value) {
                const nestedPrice = linkedAddonPrice(linkedValue, seen);
                if (nestedPrice !== undefined) return nestedPrice;
            }
            return undefined;
        }
        if (!value || typeof value !== 'object' || seen.has(value)) return undefined;
        seen.add(value);

        const catalogPrice = value.prices ?? value.price;
        if (catalogPrice !== undefined && catalogPrice !== null && catalogPrice !== '') {
            return catalogPrice;
        }

        const links = [
            value.item_Addons_id,
            value.Addons_id,
            value.addon_id,
            value.Addon_id
        ];
        for (const link of links) {
            const linkedValues = Array.isArray(link) ? link : [link];
            for (const linkedValue of linkedValues) {
                const nestedPrice = linkedAddonPrice(linkedValue, seen);
                if (nestedPrice !== undefined) return nestedPrice;
            }
        }
        return value.Item_prices;
    };

    const configuredPrice =
        linkedAddonPrice(addon?.item_Addons_id)
        ?? linkedAddonPrice(addon?.Addons_id)
        ?? linkedAddonPrice(addon?.addon_id)
        ?? linkedAddonPrice(addon?.Addon_id)
        ?? addon?.prices
        ?? addon?.price
        ?? addon?.Item_prices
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
        addonPrice = item.selectedAddons.reduce((sum, addon) => sum + getAddonSurcharge(addon), 0);
    } else if (item.addonDetails) {
        addonPrice = getAddonSurcharge(item.addonDetails);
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

const getTaxSetupId = (taxSetup) =>
    taxSetup?.Tax_setup_id ?? taxSetup?.Tax_Setup_id ?? taxSetup?.Tax_id ?? taxSetup?.tax_id ?? taxSetup?.id;

const hasTaxRate = (taxSetup) =>
    taxSetup?.rate !== undefined ||
    taxSetup?.Rate !== undefined ||
    taxSetup?.tax_rate !== undefined ||
    taxSetup?.percentage !== undefined ||
    taxSetup?.Percentage !== undefined;

const getItemTaxReference = (item) => {
    const itemData = item?.itemDetails || item;
    return itemData?.Tax_id
        ?? itemData?.tax_id
        ?? itemData?.Tax_setup_id
        ?? itemData?.tax_setup_id
        ?? itemData?.Tax
        ?? item?.Tax_id
        ?? item?.tax_id
        ?? item?.Tax_setup_id
        ?? item?.tax_setup_id
        ?? item?.Tax;
};

const resolveItemTaxSetup = (item, taxSetups, defaultTaxSetup) => {
    const taxReference = getItemTaxReference(item);
    if (taxReference === undefined || taxReference === null || taxReference === '') {
        return defaultTaxSetup;
    }

    if (typeof taxReference === 'string' && ['none', '0'].includes(taxReference.trim().toLowerCase())) {
        return null;
    }

    const referenceId = typeof taxReference === 'object'
        ? getTaxSetupId(taxReference)
        : taxReference;
    if (referenceId !== undefined && referenceId !== null) {
        const configuredTax = taxSetups.find(tax => String(getTaxSetupId(tax)) === String(referenceId));
        if (configuredTax) return getPosTaxSetup([configuredTax]);
    }

    if (typeof taxReference === 'object' && hasTaxRate(taxReference)) {
        return getPosTaxSetup([taxReference]);
    }

    return null;
};

export const getPosTaxMappingIssues = (cartItems = [], taxSetups = []) => {
    const configuredTaxes = Array.isArray(taxSetups) ? taxSetups : [];
    const hasAmbiguousDefaultTax =
        configuredTaxes.filter(isTaxSetupActive).length > 1 &&
        getPosTaxSetup(configuredTaxes) === null;

    return cartItems.reduce((issues, item) => {
        const taxReference = getItemTaxReference(item);
        if (
            taxReference === undefined ||
            taxReference === null ||
            taxReference === '' ||
            (typeof taxReference === 'string' && ['none', '0'].includes(taxReference.trim().toLowerCase()))
        ) {
            if (hasAmbiguousDefaultTax) {
                const itemData = item?.itemDetails || item;
                const itemName =
                    itemData?.['item-name'] ||
                    itemData?.item_name ||
                    itemData?.Title ||
                    itemData?.Name ||
                    itemData?.name ||
                    item?.item_name ||
                    'Item';
                issues.push(itemName);
            }
            return issues;
        }

        const referenceId = typeof taxReference === 'object'
            ? getTaxSetupId(taxReference)
            : taxReference;
        const configuredTax = referenceId === undefined || referenceId === null
            ? null
            : configuredTaxes.find(tax => String(getTaxSetupId(tax)) === String(referenceId));
        const directTaxIsValid =
            typeof taxReference === 'object' &&
            hasTaxRate(taxReference) &&
            getPosTaxSetup([taxReference]) !== null;

        const hasUnresolvedMapping = configuredTax
            ? !isTaxSetupActive(configuredTax)
            : !directTaxIsValid;
        if (hasUnresolvedMapping) {
            const itemData = item?.itemDetails || item;
            const itemName =
                itemData?.['item-name'] ||
                itemData?.item_name ||
                itemData?.Title ||
                itemData?.Name ||
                itemData?.name ||
                item?.item_name ||
                'Item';
            issues.push(itemName);
        }
        return issues;
    }, []);
};

export const calculatePosTaxBreakdown = (
    cartItems = [],
    taxSetups = [],
    defaultTaxSetup = null,
    currency
) => {
    const configuredTaxes = Array.isArray(taxSetups) ? taxSetups : [];
    const groups = new Map();

    cartItems.forEach((item) => {
        const taxSetup = resolveItemTaxSetup(item, configuredTaxes, defaultTaxSetup);
        if (!taxSetup) return;

        const { basePrice, variantPrice, addonPrice, quantity } = calculateItemPrices(item);
        const unitPrice = roundCurrencyAmount(basePrice + variantPrice + addonPrice, currency);
        const lineTotal = roundCurrencyAmount(unitPrice * quantity, currency);
        const taxId = getTaxSetupId(taxSetup);
        const groupKey = taxId !== undefined && taxId !== null
            ? String(taxId)
            : `${taxSetup.title || ''}:${taxSetup.rate}:${taxSetup.type}`;
        const existingGroup = groups.get(groupKey);

        if (existingGroup) {
            existingGroup.subTotal += lineTotal;
        } else {
            groups.set(groupKey, { taxSetup, subTotal: lineTotal });
        }
    });

    return Array.from(groups.entries()).map(([id, group]) => {
        const rateValue = Number(group.taxSetup.rate || 0);
        const rate = Number.isFinite(rateValue) ? rateValue : 0;
        const type = group.taxSetup.type || 'Exclusive';
        const isInclusive = String(type).trim().toLowerCase() === 'inclusive';
        const grossSubTotal = roundCurrencyAmount(group.subTotal, currency);
        const taxAmount = roundCurrencyAmount(
            isInclusive
                ? grossSubTotal - grossSubTotal / (1 + rate / 100)
                : grossSubTotal * (rate / 100),
            currency
        );
        const taxableBasis = roundCurrencyAmount(
            isInclusive ? grossSubTotal - taxAmount : grossSubTotal,
            currency
        );

        return {
            id,
            title: group.taxSetup.title || '',
            rate,
            type,
            taxableBasis,
            taxAmount
        };
    });
};

/**
 * Computes subtotal, tax, and grand total for cart
 */
export const calculateCartTotals = (
    cartItems = [],
    taxRate = 0,
    currency,
    taxType,
    taxSetups = [],
    defaultTaxSetup
) => {
    const rawSubTotal = cartItems.reduce((acc, item) => {
        const { basePrice, variantPrice, addonPrice, quantity } = calculateItemPrices(item);
        const unitPrice = roundCurrencyAmount(basePrice + variantPrice + addonPrice, currency);
        return acc + roundCurrencyAmount(unitPrice * quantity, currency);
    }, 0);

    const parsedRate = Number(taxRate || 0);
    const rate = Number.isFinite(parsedRate) ? parsedRate : 0;
    const subTotal = roundCurrencyAmount(rawSubTotal, currency);
    const fallbackTaxSetup = defaultTaxSetup === undefined
        ? { title: '', rate, type: taxType || 'Exclusive' }
        : defaultTaxSetup;
    const taxBreakdown = calculatePosTaxBreakdown(
        cartItems,
        taxSetups,
        fallbackTaxSetup,
        currency
    );
    const taxAmount = roundCurrencyAmount(
        taxBreakdown.reduce((sum, tax) => sum + tax.taxAmount, 0),
        currency
    );
    const total = roundCurrencyAmount(subTotal + taxAmount, currency);

    return {
        subTotal,
        taxRate: rate,
        taxAmount,
        total
    };
};

export const getVerifiedOrderTotal = (orderId, loadedOrderId, total) => {
    if (
        orderId === null
        || orderId === undefined
        || loadedOrderId === null
        || loadedOrderId === undefined
        || String(orderId) !== String(loadedOrderId)
    ) {
        return null;
    }

    const parsedTotal = Number(total);
    return Number.isFinite(parsedTotal) && parsedTotal > 0 ? parsedTotal : null;
};

export const normalizeSavedOrderTotal = (total, currency) => {
    const amount = Number(total);
    if (!Number.isFinite(amount)) return amount;
    return roundCurrencyAmount(amount, currency);
};

export const getStripeOrderTotalCorrection = (order, currency) => {
    const savedTotal = Number(
        order?.Total
        ?? order?.total
        ?? order?.Grand_Total
        ?? order?.grand_total
        ?? order?.total_amount
    );
    if (!Number.isFinite(savedTotal) || savedTotal <= 0) return null;

    const normalizedTotal = normalizeSavedOrderTotal(savedTotal, currency);
    if (normalizedTotal === savedTotal) return null;

    const correction = {
        Total: normalizedTotal,
        Grand_Total: normalizedTotal,
        total_amount: normalizedTotal
    };
    const subtotal = Number(order?.SubTotal ?? order?.subtotal);
    const tax = Number(order?.Tax ?? order?.tax);
    if (Number.isFinite(subtotal)) {
        correction.SubTotal = normalizeSavedOrderTotal(subtotal, currency);
    }
    if (Number.isFinite(tax)) {
        correction.Tax = normalizeSavedOrderTotal(tax, currency);
    }
    return correction;
};

export const isValidStripeOrderTotal = (total, currency) => {
    const amount = Number(total);
    if (!Number.isFinite(amount) || amount <= 0) return false;
    return getCurrencyFractionDigits(currency) !== 0 || Number.isInteger(amount);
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
    posType = 'Food',
    slot,
    taxAmount = 0
}) => {
    const customerId = selectedCustomer?.Customer_id || selectedCustomer?.id;
    const tableId = getPosTableId(selectedTable);
    const isDineIn = normalizeDiningOption(diningOption) === 'Dine in';

    const items = cartItems.map(item => {
        const quantity = Number(item.item_Quentry) || 1;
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
            notes: item.notes || ''
        };
    });

    const payload = {
        items,
        Tax: Number.isFinite(Number(taxAmount)) ? Number(taxAmount) : 0,
        Dining_Option: diningOption,
        Order_Type: posType,
        Restaurant_id: restaurantId,
        Kitchen_id: kitchenId,
        Order_Status: 'Preparing',
        payment_status: 'Pending',
        Status: true
    };

    if (customerId !== undefined && customerId !== null) {
        payload.Customer_id = customerId;
    }

    if (isDineIn && tableId) {
        payload.Table_id = tableId;
    }

    if (isDineIn && slot) {
        payload.Restaurant_slot_id = slot.slot_id || slot._id || slot.id;
        payload.Slot_Type = slot.slot_type || slot.slots;
        payload.Slot_Time = slot.slots_time || slot.time;
        if (slot.date) payload.Slot_Date = slot.date;
    }

    return payload;
};
