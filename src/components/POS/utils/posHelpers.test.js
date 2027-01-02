import {
    buildCashPaymentPayload,
    buildPosOrderPayload,
    calculateCartTotals,
    calculatePosTaxBreakdown,
    calculateItemPrices,
    getAddonOptionId,
    mergeAddonCatalogDetails,
    getAddonName,
    getAddonSurcharge,
    getPosOrderErrorMessage,
    getPosTaxSetup,
    getPosTaxMappingIssues,
    getVerifiedOrderTotal,
    getStripeOrderTotalCorrection,
    normalizeSavedOrderTotal,
    isValidStripeOrderTotal,
    shouldRequireDineInSlot,
    flattenAvailablePosSlots,
    hasSamePosOrderExceptSlot,
    getVariantOptionId,
    getVariantName,
    getVariantSurcharge
} from './posHelpers';

describe('POS generated slot availability', () => {
    test('flattens generated days and only returns available slots', () => {
        expect(flattenAvailablePosSlots({
            data: {
                generated_slots: [{
                    date: '2026-12-25',
                    day: 'Friday',
                    slots: [
                        { _id: 'open', slot_type: 'lunch', slots_time: '12:00 - 13:00', available: true },
                        { _id: 'booked', slot_type: 'lunch', slots_time: '13:00 - 14:00', available: false }
                    ]
                }]
            }
        })).toEqual([{
            _id: 'open',
            slot_type: 'lunch',
            slots_time: '12:00 - 13:00',
            available: true,
            date: '2026-12-25',
            day: 'Friday',
            time: '12:00 - 13:00'
        }]);
    });

    test('does not expose generated slots when the API response shape is invalid', () => {
        expect(flattenAvailablePosSlots({ data: { generated_slots: null } })).toEqual([]);
    });

    test('hides a slot already booked for the selected table and date', () => {
        const response = {
            data: {
                generated_slots: [{
                    date: '2026-12-25',
                    day: 'Friday',
                    slots: [
                        { _id: 'slot-1', slots_time: '12:00 PM - 01:00 PM', available: true },
                        { _id: 'slot-2', slots_time: '01:00 PM - 02:00 PM', available: true },
                        { _id: 'slot-3', slots_time: '02:00 PM - 03:00 PM', available: true, is_full: true }
                    ]
                }]
            }
        };
        const bookings = [{
            Reservations_id: 100,
            Table_id: 5,
            Date_time: '2026-12-25T12:00:00.000Z',
            slots_time: '12:00 PM - 01:00 PM',
            Status: true
        }];

        expect(flattenAvailablePosSlots(response, bookings, 5).map((slot) => slot._id))
            .toEqual(['slot-2']);

        expect(flattenAvailablePosSlots(response, [
            { ...bookings[0], Date_time: '2026-12-26T12:00:00.000Z' },
            { ...bookings[0], Table_id: 6 },
            { ...bookings[0], Status: 'Cancelled' }
        ], 5)).toHaveLength(2);
        expect(flattenAvailablePosSlots(response, [{
            POS_Order_id: 101,
            Table_id: 5,
            Restaurant_slot_id: 'slot-1',
            Slot_Date: '2026-12-25',
            Slot_Time: '12:00 PM - 01:00 PM',
            Order_Status: 'Preparing'
        }], 5).map((slot) => slot._id)).toEqual(['slot-2']);
    });

    test('uses the canonical slot identifier and date in the POS order payload', () => {
        const payload = buildPosOrderPayload({
            cartItems: [{ item_id: 1, item_Quentry: 1 }],
            diningOption: 'Dine in',
            selectedTable: { Table_id: 619 },
            slot: {
                slot_id: 'slot-2027-01-05-morning',
                slot_type: 'morning',
                slots_time: '10:00 AM - 11:00 AM',
                date: '2027-01-05'
            },
            kitchenId: 1
        });

        expect(payload).toMatchObject({
            Dining_Option: 'Dine in',
            Table_id: 619,
            Restaurant_slot_id: 'slot-2027-01-05-morning',
            Slot_Type: 'morning',
            Slot_Time: '10:00 AM - 11:00 AM',
            Slot_Date: '2027-01-05'
        });
    });

    test('recognizes the saved order after its now-booked slot is cleared from selection', () => {
        expect(hasSamePosOrderExceptSlot(
            {
                items: [{ item_id: 7 }],
                Table_id: 2,
                Restaurant_slot_id: 'slot-2',
                Slot_Date: '2026-12-26',
                client_order_id: 'retry'
            },
            {
                items: [{ item_id: 7 }],
                Table_id: 2,
                Restaurant_slot_id: 'slot-1',
                Slot_Type: 'lunch',
                Slot_Time: '12:00 - 13:00',
                Slot_Date: '2026-12-25',
                client_order_id: 'original'
            }
        )).toBe(true);

        expect(hasSamePosOrderExceptSlot(
            { items: [{ item_id: 8 }], Table_id: 2 },
            { items: [{ item_id: 7 }], Table_id: 2, Restaurant_slot_id: 'slot-1' }
        )).toBe(false);
    });
});

describe('cash payment payload', () => {
    test('sends tendered amount and change due as numbers', () => {
        expect(buildCashPaymentPayload({
            Payment_Options_id: 27,
            payment_method: 'Cash',
            paymentStatus: 'Success',
            Order_id: 686
        }, '11', 0)).toEqual({
            Payment_Options_id: 27,
            payment_method: 'Cash',
            paymentStatus: 'Success',
            Order_id: 686,
            amount: 11,
            tendered_amount: 11,
            change_due: 0
        });
    });
});

describe('POS dine-in slot requirements', () => {
    test('allows dine-in orders when no slots are configured', () => {
        expect(shouldRequireDineInSlot({ slots: [] })).toBe(false);
    });

    test('requires slot selection when slots exist or the slot list failed to load', () => {
        expect(shouldRequireDineInSlot({ slots: [{ _id: 'slot-1' }] })).toBe(true);
        expect(shouldRequireDineInSlot({ loading: true })).toBe(true);
        expect(shouldRequireDineInSlot({ error: true })).toBe(true);
    });
});

describe('POS bill and checkout amounts', () => {
    test('uses a saved total only when it belongs to the active order', () => {
        expect(getVerifiedOrderTotal(521, '521', 35238)).toBe(35238);
        expect(getVerifiedOrderTotal(521, '520', 35238)).toBeNull();
        expect(getVerifiedOrderTotal(521, '521', 0)).toBeNull();
    });

    test('requires Stripe totals to be positive and whole for zero-decimal currencies', () => {
        expect(isValidStripeOrderTotal(7277, 'XOF')).toBe(true);
        expect(isValidStripeOrderTotal(7277.5, 'XOF')).toBe(false);
        expect(isValidStripeOrderTotal(7277.5, 'USD')).toBe(true);
        expect(isValidStripeOrderTotal(0, 'XOF')).toBe(false);
    });

    test('normalizes fractional saved XOF totals to whole currency units', () => {
        const savedTotal = normalizeSavedOrderTotal(
            getVerifiedOrderTotal(555, '555', 9099.3),
            'XOF'
        );

        expect(savedTotal).toBe(9099);
        expect(isValidStripeOrderTotal(savedTotal, 'XOF')).toBe(true);
        expect(getStripeOrderTotalCorrection({
            SubTotal: 8666,
            Tax: 433.3,
            Total: 9099.3
        }, 'XOF')).toEqual({
            SubTotal: 8666,
            Tax: 433,
            Total: 9099,
            Grand_Total: 9099,
            total_amount: 9099
        });
        expect(getStripeOrderTotalCorrection({ Total: 9099 }, 'XOF')).toBeNull();
    });

    test('normalizes saved totals to the currency precision when fractions are supported', () => {
        expect(normalizeSavedOrderTotal(11560.567, 'USD')).toBe(11560.57);
    });

    test('resolves variant and add-on names from either root or populated relation fields', () => {
        expect(getVariantName({
            Variants: 'Regular Glass',
            item_Variants_id: { item_Variants_id: 12 }
        })).toBe('Regular Glass');
        expect(getVariantName({
            item_Variants_id: { Variants: 'Large' }
        })).toBe('Large');
        expect(getAddonName({
            Addons: 'Extra Cheese',
            item_Addons_id: { item_Addons_id: 24 }
        })).toBe('Extra Cheese');
        expect(getAddonName({
            item_Addons_id: { Addons: 'Oat Milk' }
        })).toBe('Oat Milk');
    });

    test('resolves the selected add-on ID from its mapping row', () => {
        expect(getAddonOptionId({
            item_map_Addons_id: 4,
            item_Addons_id: { item_Addons_id: 24 }
        })).toBe(24);
        expect(getAddonOptionId({ item_Addons_id: 24 })).toBe(24);
    });

    test('replaces a mapping row price with the fetched add-on catalog record', () => {
        const mappedAddon = {
            Item_prices: 6780,
            item_Addons_id: 24
        };
        const hydratedAddon = mergeAddonCatalogDetails(
            mappedAddon,
            { item_Addons_id: 24, Addons: 'Extra Syrup', prices: 150 },
            24
        );

        expect(getAddonOptionId(hydratedAddon)).toBe(24);
        expect(getAddonSurcharge(hydratedAddon)).toBe(150);
    });

    test('uses the linked add-on catalog price before a mapping-row price', () => {
        expect(getAddonSurcharge({
            Item_prices: 6780,
            item_Addons_id: { prices: 500 }
        })).toBe(500);
        expect(getAddonSurcharge({
            Item_prices: 6780,
            item_Addons_id: {
                item_Addons_id: { prices: 150 }
            }
        })).toBe(150);
        expect(getAddonSurcharge({ Item_prices: 300 })).toBe(300);
    });

    test('resolves add-on catalog prices through alternate nested relation fields', () => {
        const addon = {
            Item_prices: 6780,
            Addons_id: {
                Item_prices: 6780,
                Addons_id: [{ Addons: 'Extra Syrup', prices: 150 }]
            }
        };
        expect(getAddonSurcharge(addon)).toBe(150);
        expect(calculateItemPrices({
            item_Quentry: 1,
            itemDetails: { Price: 6780 },
            addonDetails: addon
        })).toMatchObject({
            addonPrice: 150,
            totalPrice: 6930
        });
    });

    test('calculates the cart subtotal and tax using the linked add-on price', () => {
        const cart = [{
            item_Quentry: 2,
            itemDetails: { Price: 6780 },
            addonDetails: {
                Item_prices: 6780,
                item_Addons_id: { prices: 500 }
            }
        }];

        expect(calculateCartTotals(cart, 5, 'XOF')).toMatchObject({
            subTotal: 14560,
            taxAmount: 728,
            total: 15288
        });
    });

    test('keeps XOF cart line price and bill totals consistent with a nested add-on price', () => {
        const cart = [{
            item_Quentry: 1,
            itemDetails: { Price: 6780 },
            addonDetails: {
                Item_prices: 6780,
                item_Addons_id: {
                    item_Addons_id: { Addons: 'Extra Syrup', prices: 150 }
                }
            }
        }];

        expect(calculateItemPrices(cart[0])).toMatchObject({
            basePrice: 6780,
            addonPrice: 150,
            totalPrice: 6930
        });
        expect(calculateCartTotals(cart, 5, 'XOF')).toMatchObject({
            subTotal: 6930,
            taxAmount: 347,
            total: 7277
        });
    });

    const cartItems = [{
        item_id: 12,
        item_Quentry: 2,
        itemDetails: { Price: 10.25, 'item-name': 'Chocolate Brownie' },
        variantDetails: { Item_prices: 1.5 },
        addonDetails: { Item_prices: 0.75 }
    }];

    test('calculates item, tax, and bill totals without dropping cents', () => {
        expect(calculateCartTotals(cartItems, 10)).toEqual({
            subTotal: 25,
            taxRate: 10,
            taxAmount: 2.5,
            total: 27.5
        });
    });

    test('adds inclusive tax to the POS total', () => {
        expect(calculateCartTotals(cartItems, 5, 'XOF', 'Inclusive')).toEqual({
            subTotal: 26,
            taxRate: 5,
            taxAmount: 1,
            total: 27
        });
    });

    test('includes the displayed inclusive tax amount in the POS payable total', () => {
        expect(calculateCartTotals([{
            item_id: 25,
            item_Quentry: 1,
            itemDetails: { Price: 6780 }
        }], 5, 'XOF', 'Inclusive')).toEqual({
            subTotal: 6780,
            taxRate: 5,
            taxAmount: 323,
            total: 7103
        });
    });

    test('selects the first active configured tax instead of an inactive row', () => {
        expect(getPosTaxSetup([
            { title: 'Old tax', rate: 10, Status: false },
            { title: 'Demo Tax', rate: '5', type: 'Exclusive', Status: true }
        ])).toMatchObject({
            title: 'Demo Tax',
            rate: 5,
            type: 'Exclusive'
        });
        expect(getPosTaxSetup([{ title: 'Disabled', rate: 10, status: 'inactive' }])).toBeNull();
    });

    test('does not use API ordering to choose a default when multiple taxes are active', () => {
        const taxSetups = [
            { Tax_setup_id: 1, title: 'Demo Tax', rate: 5, Status: true },
            { Tax_setup_id: 2, title: 'Coffee Tax', rate: 10, Status: true }
        ];
        const cart = [{
            item_id: 25,
            itemDetails: { Price: 3750, 'item-name': 'Coffee' }
        }];

        expect(getPosTaxSetup(taxSetups)).toBeNull();
        expect(getPosTaxSetup([...taxSetups].reverse())).toBeNull();
        expect(getPosTaxMappingIssues(cart, taxSetups)).toEqual(['Coffee']);
        expect(getPosTaxMappingIssues(cart, [...taxSetups].reverse())).toEqual(['Coffee']);
    });

    test('uses the menu item tax mapping and keeps a separate named tax breakdown', () => {
        const taxSetups = [
            { Tax_setup_id: 1, title: 'Demo Tax', rate: 5, type: 'Exclusive', Status: true },
            { Tax_setup_id: 2, title: 'Coffee Tax', rate: 10, type: 'Exclusive', Status: true }
        ];
        const cart = [
            {
                item_id: 25,
                item_Quentry: 1,
                itemDetails: { Price: 3750, Tax_id: 2 }
            },
            {
                item_id: 26,
                item_Quentry: 1,
                itemDetails: { Price: 7500, Tax_id: 1 }
            }
        ];
        const defaultTaxSetup = getPosTaxSetup([taxSetups[0]]);

        expect(calculateCartTotals(
            cart,
            defaultTaxSetup.rate,
            'XOF',
            defaultTaxSetup.type,
            taxSetups,
            defaultTaxSetup
        )).toMatchObject({
            subTotal: 11250,
            taxAmount: 750,
            total: 12000
        });
        expect(calculatePosTaxBreakdown(cart, taxSetups, defaultTaxSetup, 'XOF')).toEqual([
            {
                id: '2',
                title: 'Coffee Tax',
                rate: 10,
                type: 'Exclusive',
                taxableBasis: 3750,
                taxAmount: 375
            },
            {
                id: '1',
                title: 'Demo Tax',
                rate: 5,
                type: 'Exclusive',
                taxableBasis: 7500,
                taxAmount: 375
            }
        ]);
    });

    test('sends menu item identifiers and tax without client-calculated prices or totals', () => {
        const taxBreakdown = [{
            id: 'tax-5',
            title: 'Demo Tax',
            rate: 5,
            type: 'Exclusive',
            taxableBasis: 25,
            taxAmount: 1.25
        }];
        const payload = buildPosOrderPayload({
            cartItems,
            selectedCustomer: { Customer_id: 3 },
            diningOption: 'Take Away',
            kitchenId: 1,
            taxAmount: 2.5,
            taxBreakdown
        });

        expect(payload.items[0]).toMatchObject({
            item_name_snapshot: 'Chocolate Brownie',
            item_Quentry: 2
        });
        expect(payload.items[0]).not.toHaveProperty('item_price');
        expect(payload.items[0]).not.toHaveProperty('variant_price');
        expect(payload.items[0]).not.toHaveProperty('addon_price');
        expect(payload.items[0]).not.toHaveProperty('line_total');
        expect(payload).toMatchObject({
            Tax: 2.5,
            Order_Status: 'Preparing',
            payment_status: 'Pending'
        });
        expect(payload).not.toHaveProperty('SubTotal');
        expect(payload).not.toHaveProperty('Total');
        expect(payload).not.toHaveProperty('Grand_Total');
        expect(payload).not.toHaveProperty('total_amount');
    });

    test('includes the calculated tax in the order request used for payment', () => {
        const cart = [{
            item_id: 1,
            item_Quentry: 1,
            itemDetails: { Price: 8000, 'item-name': 'Mojito fraise' }
        }];
        const taxSetups = [{
            Tax_setup_id: 1,
            title: 'VAT',
            rate: 18,
            type: 'Exclusive',
            Status: true
        }];
        const taxSetup = getPosTaxSetup(taxSetups);
        const totals = calculateCartTotals(
            cart,
            taxSetup.rate,
            'XOF',
            taxSetup.type,
            taxSetups,
            taxSetup
        );
        const payload = buildPosOrderPayload({
            cartItems: cart,
            diningOption: 'Take Away',
            kitchenId: 1,
            taxAmount: totals.taxAmount,
            currency: 'XOF'
        });

        expect(totals).toMatchObject({ subTotal: 8000, taxAmount: 1440, total: 9440 });
        expect(payload.Tax).toBe(1440);
        expect(payload).not.toHaveProperty('Total');
    });

    test('builds a walk-in dine-in order without requiring customer or table data', () => {
        const payload = buildPosOrderPayload({
            cartItems,
            diningOption: 'Dine in',
            kitchenId: 1
        });

        expect(payload).not.toHaveProperty('Customer_id');
        expect(payload).not.toHaveProperty('Table_id');
        expect(payload.Dining_Option).toBe('Dine in');
        expect(payload.items).toHaveLength(1);
    });

    test('sends the selected table Table_id and ignores a generic global id', () => {
        const payload = buildPosOrderPayload({
            cartItems,
            diningOption: 'Dine in',
            selectedTable: { Table_id: 56, 'Table-name': 'Table 3' },
            kitchenId: 1
        });
        const invalidSelection = buildPosOrderPayload({
            cartItems,
            diningOption: 'Dine in',
            selectedTable: { id: 56, name: 'Table 3' },
            kitchenId: 1
        });

        expect(payload.Table_id).toBe(56);
        expect(invalidSelection).not.toHaveProperty('Table_id');
    });

    test('omits table and slot data from takeaway orders even if stale selections exist', () => {
        const payload = buildPosOrderPayload({
            cartItems,
            diningOption: 'Take away',
            selectedTable: { Table_id: 9 },
            slot: { _id: 'slot-1', slot_type: 'lunch', time: '12:00 - 13:00' },
            kitchenId: 1
        });

        expect(payload).not.toHaveProperty('Table_id');
        expect(payload).not.toHaveProperty('Restaurant_slot_id');
        expect(payload).not.toHaveProperty('Slot_Type');
        expect(payload).not.toHaveProperty('Slot_Time');
    });

    test('calculates the full POS amount due from base, variant, add-on, and configured tax', () => {
        const orderItems = [{
            item_id: 24,
            item_Quentry: 1,
            itemDetails: { Price: 2500 },
            variantDetails: { Item_prices: 2500 },
            addonDetails: { Item_prices: 2500 }
        }];

        expect(calculateCartTotals(orderItems, 5)).toEqual({
            subTotal: 7500,
            taxRate: 5,
            taxAmount: 375,
            total: 7875
        });
        const screenshotOrderItems = [{
            item_id: 25,
            item_Quentry: 1,
            itemDetails: { Price: 3000 },
            addonDetails: { Item_prices: 3000 }
        }];
        const orderPayload = buildPosOrderPayload({
            cartItems: screenshotOrderItems,
            selectedCustomer: { Customer_id: 3 },
            diningOption: 'Dine in',
            selectedTable: { Table_id: 9 },
            kitchenId: 1,
            taxAmount: 300
        });

        expect(orderPayload.items[0]).toMatchObject({
            item_id: 25,
            item_Quentry: 1
        });
        expect(orderPayload).toMatchObject({
            Tax: 300,
            Order_Status: 'Preparing',
            payment_status: 'Pending'
        });
    });

    describe('POS order creation errors', () => {
        const translate = (key, fallback) => fallback;

        test('shows backend field validation details', () => {
            expect(getPosOrderErrorMessage({
                status: 422,
                validationErrors: ['items.0.item_id: is required']
            }, translate)).toBe('Order could not be created: items.0.item_id: is required');
        });

        test('shows backend field_errors without replacing the field-specific message', () => {
            expect(getPosOrderErrorMessage({
                status: 400,
                message: 'Validation error',
                field_errors: {
                    'items[0].item_Quentry': 'Item quantity is required for each item'
                }
            }, translate)).toBe(
                'Order could not be created: items[0].item_Quentry: Item quantity is required for each item'
            );
        });

        test('gives actionable guidance when the server omits field details', () => {
            expect(getPosOrderErrorMessage({
                status: 400,
                message: 'Validation error'
            }, translate)).toContain('Review the customer, dining option, table');
        });

        test('warns to check Orders before retrying an unconfirmed request', () => {
            expect(getPosOrderErrorMessage({
                status: 0,
                message: 'No response from server'
            }, translate)).toContain('Check Orders before retrying');
        });
    });

    test('rounds the client-side cart preview without sending those totals with the order', () => {
        const fractionalCart = [{
            item_id: 18,
            item_Quentry: 2,
            itemDetails: { Price: 10.25 }
        }];

        expect(calculateCartTotals(fractionalCart, 10, 'XOF')).toEqual({
            subTotal: 20,
            taxRate: 10,
            taxAmount: 2,
            total: 22
        });

        const payload = buildPosOrderPayload({
            cartItems: fractionalCart,
            selectedCustomer: { Customer_id: 3 },
            diningOption: 'Take Away',
            taxAmount: 2,
            currency: 'XOF'
        });

        expect(payload).toMatchObject({
            Tax: 2,
            payment_status: 'Pending',
            items: [{ item_id: 18, item_Quentry: 2 }]
        });
        expect(payload).not.toHaveProperty('Total');
        expect(payload.items[0]).not.toHaveProperty('unit_price');
        expect(payload.items[0]).not.toHaveProperty('line_total');
    });

    test('rounds whole-currency tax once from the configured cart-wide rate', () => {
        expect(calculateCartTotals([{
            item_id: 22,
            item_Quentry: 1,
            itemDetails: { Price: 4750 }
        }], 5, 'XOF', 'Exclusive')).toEqual({
            subTotal: 4750,
            taxRate: 5,
            taxAmount: 238,
            total: 4988
        });
    });

    test('uses the selected variant ID and its configured zero surcharge instead of a stale mapping price', () => {
        const mappedVariant = {
            item_map_Variants_id: 45,
            Item_prices: 3250,
            item_Variants_id: {
                item_Variants_id: 19,
                Variants: 'Regular Glass',
                prices: 0
            }
        };
        const cartItem = {
            item_id: 31,
            item_Quentry: 1,
            item_Variants_id: getVariantOptionId(mappedVariant),
            itemDetails: { Price: 3250, 'item-name': 'Fresh Lime Soda' },
            variantDetails: mappedVariant
        };

        expect(getVariantOptionId(mappedVariant)).toBe(19);
        expect(getVariantSurcharge(mappedVariant)).toBe(0);
        expect(calculateItemPrices(cartItem)).toMatchObject({
            basePrice: 3250,
            variantPrice: 0,
            singleItemPrice: 3250,
            totalPrice: 3250
        });
        expect(calculateCartTotals([cartItem], 10)).toEqual({
            subTotal: 3250,
            taxRate: 10,
            taxAmount: 325,
            total: 3575
        });

        const payload = buildPosOrderPayload({
            cartItems: [cartItem],
            selectedCustomer: { Customer_id: 1 },
            diningOption: 'Take Away',
            kitchenId: 1,
            taxAmount: 325
        });
        expect(payload.items[0]).toMatchObject({
            item_Variants_id: 19
        });
        expect(payload.items[0]).not.toHaveProperty('variant_price');
        expect(payload).not.toHaveProperty('Total');
    });

    test('builds the Fresh Lime order without client-calculated totals or prices', () => {
        const payload = buildPosOrderPayload({
            cartItems: [{
                item_id: 101,
                item_Quentry: 1,
                item_Variants_id: 12,
                itemDetails: { Price: 6500, 'item-name': 'Fresh Lime' },
                variantDetails: {
                    item_Variants_id: { item_Variants_id: 12, Variants: 'Regular Glass', prices: 0 }
                }
            }],
            selectedCustomer: { Customer_id: 7 },
            diningOption: 'Take away',
            taxAmount: 325,
            currency: 'XOF'
        });

        expect(payload).toMatchObject({
            Dining_Option: 'Take away',
            Tax: 325,
            Order_Status: 'Preparing',
            payment_status: 'Pending',
            items: [{
                item_id: 101,
                item_Quentry: 1,
                item_Variants_id: 12
            }]
        });
        expect(payload).not.toHaveProperty('Total');
        expect(payload.items[0]).not.toHaveProperty('unit_price');
        expect(payload.items[0]).not.toHaveProperty('line_total');
    });
});
