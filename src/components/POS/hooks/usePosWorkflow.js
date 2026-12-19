import { useState, useRef, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

// TanStack Query Hooks
import {
    useRestaurant,
    useTaxSetup,
    useMappedTables,
    usePosItems,
    useCreatePosOrder
} from '../../../hooks/queries/usePos';
import { useKitchenStations, useSendToKitchen } from '../../../hooks/queries/useKitchen';
import { useCategories } from '../../../hooks/queries/useCategories';
import { useFloors } from '../../../hooks/queries/useFloorPlan';
import { useCustomers, useCreateCustomer, useUpdateCustomer } from '../../../hooks/queries/useCustomers';
import { useGetItemOptionsMutation } from '../../../hooks/queries/useMenuItems';
import { useTables } from '../../../hooks/queries/useTables';
import addonsService from '../../../services/addonsService';
import { resolveCurrencySymbol } from '../../../utils/currencyUtils';

// Helpers
import {
    calculateCartTotals,
    calculatePosTaxBreakdown,
    buildPosOrderPayload,
    validateOrderPrerequisites,
    formatCurrency,
    getVariantOptionId,
    getAddonOptionId,
    mergeAddonCatalogDetails,
    getPosOrderErrorMessage,
    getPosTaxSetup,
    getPosTaxMappingIssues
} from '../utils/posHelpers';
import {
    clearPosDraft,
    clearPosOrderRequest,
    loadPosDraft,
    preparePosOrderRequest,
    savePosDraft
} from '../utils/posDraftStorage';

/**
 * Main workflow hook encapsulating state, data queries, and actions for POS
 */
export const usePosWorkflow = () => {
    const { i18n, t } = useTranslation(['pos']);
    const [initialPosDraft] = useState(loadPosDraft);

    // UI Mode & Segmented Tab
    const [selectedTab, setSelectedTab] = useState('All');
    const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'list'
    const [posType, setPosType] = useState('Food'); // 'Food' | 'Bar'
    const [showBoxes, setShowBoxes] = useState(false);
    const [showBoxes3, setShowBoxes3] = useState(false);
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [selectedDining, setSelectedDining] = useState(() => initialPosDraft.selectedDining ?? null);

    // Modals
    const [isQrMenuOrdersOpen, setIsQrMenuOrdersOpen] = useState(false);
    const [isNotesListOpen, setIsNotesListOpen] = useState(false);

    // Category & Search Filtering
    const [selectedCategory, setSelectedCategory] = useState('All');
    const [selectedCategoryId, setSelectedCategoryId] = useState(null);
    const [itemSearchTerm, setItemSearchTerm] = useState('');

    // TanStack React Query Hooks
    const {
        data: restaurantData,
        isLoading: isRestaurantLoading,
        error: restaurantError,
        refetch: refetchRestaurant
    } = useRestaurant();
    const {
        data: kitchenStations = [],
        isLoading: isKitchenLoading,
        isError: isKitchenError,
        error: kitchenError,
        isFetched: isKitchenFetched,
        isFetching: isKitchenFetching,
        refetch: refetchKitchenStations
    } = useKitchenStations();
    const { data: taxSetupData = [] } = useTaxSetup();
    const { data: rawCategories = [] } = useCategories();
    const {
        data: rawItems = [],
        isLoading: isItemsLoading,
        isFetching: isItemsFetching,
        error: itemsError,
        refetch: refetchPosItems
    } = usePosItems();

    const {
        data: rawFloors = [],
        isLoading: isFloorsLoading,
        isError: isFloorsError,
        error: floorsError,
        isFetched: areFloorsFetched,
        isFetching: areFloorsFetching,
        refetch: refetchFloors
    } = useFloors();
    const { data: rawTables = [], isLoading: isTablesLoading } = useMappedTables();
    const { getTables } = useTables();
    const rawStoreTables = getTables?.data;
    const {
        data: customers = [],
        isLoading: isCustomersLoading,
        isError: isCustomersError,
        error: customersError,
        isFetched: areCustomersFetched,
        isFetching: areCustomersFetching,
        refetch: refetchCustomers
    } = useCustomers();
    const createPosOrderMutation = useCreatePosOrder();
    const sendToKitchenMutation = useSendToKitchen();
    const createCustomerMutation = useCreateCustomer();
    const updateCustomerMutation = useUpdateCustomer();
    const getItemOptionsMutation = useGetItemOptionsMutation();

    // Derived Context IDs & Configurations
    const restaurantObj = useMemo(() => {
        if (!restaurantData) return null;
        if (Array.isArray(restaurantData)) return restaurantData[0] || null;
        if (restaurantData?.data) {
            return Array.isArray(restaurantData.data) ? restaurantData.data[0] : restaurantData.data;
        }
        return restaurantData;
    }, [restaurantData]);

    const restaurantId = restaurantObj?.Store_id || restaurantObj?.store_id || restaurantObj?.id || undefined;
    const configuredStoreName =
        restaurantObj?.restaurant_name ||
        restaurantObj?.store_name ||
        restaurantObj?.Name ||
        restaurantObj?.name;
    const isStoreConfigured = Boolean(
        restaurantObj &&
        String(configuredStoreName || '').trim()
    );
    const menuItemsList = Array.isArray(rawItems?.data)
        ? rawItems.data
        : Array.isArray(rawItems)
        ? rawItems
        : [];
    const registerLoadError = restaurantError || itemsError;
    const registerErrorStatus = Number(registerLoadError?.status || registerLoadError?.response?.status);
    const hasRegisterPermissionError = registerErrorStatus === 401 || registerErrorStatus === 403;

    const retryRegisterLoad = () => Promise.all([
        refetchRestaurant(),
        refetchPosItems()
    ]);

    const kitchenStationsList = useMemo(() => {
        if (Array.isArray(kitchenStations)) return kitchenStations;
        if (Array.isArray(kitchenStations?.data)) return kitchenStations.data;
        return [];
    }, [kitchenStations]);

    const kitchenId = kitchenStationsList[0]?.Kitchen_id || kitchenStationsList[0]?.id || 1;
    const taxSetup = useMemo(() => getPosTaxSetup(taxSetupData), [taxSetupData]);
    const taxRate = taxSetup?.rate ?? 0;
    const floors = Array.isArray(rawFloors) ? rawFloors : [];

    // Keep monetary identity tied to the restaurant profile, not the UI language.
    const currency = useMemo(() => {
        const raw = restaurantObj?.currency || restaurantData?.currency;
        return resolveCurrencySymbol(raw);
    }, [restaurantObj, restaurantData?.currency, i18n.language]);

    // Prefer authenticated mappings, but enrich/navigate with the authenticated
    // store-table list because mapping responses can contain only IDs or omit
    // nested table details.
    const tables = useMemo(() => {
        const mappings = Array.isArray(rawTables) ? rawTables : [];
        const storeTables = Array.isArray(rawStoreTables) ? rawStoreTables : [];
        const storeTablesById = new Map(
            storeTables
                .map((table) => [String(table?.Table_id ?? table?.table_id ?? table?.id ?? table?._id ?? ''), table])
                .filter(([id]) => id)
        );

        const getTableId = (item) => {
            const details = item?.table_id && typeof item.table_id === 'object' ? item.table_id : item;
            return details?.Table_id ?? details?.table_id ?? details?.id ?? details?._id ??
                (typeof item?.table_id !== 'object' ? item?.table_id : undefined);
        };

        const normalizeMapping = (item) => {
            const id = getTableId(item);
            const nestedDetails = item?.table_id && typeof item.table_id === 'object' ? item.table_id : null;
            const storeTable = id != null ? storeTablesById.get(String(id)) : null;
            const tableDetails = nestedDetails && Object.keys(nestedDetails).length > 1
                ? { ...storeTable, ...nestedDetails }
                : storeTable || nestedDetails || item;
            const floor =
                item?.floor_id ??
                item?.Floor_id ??
                tableDetails?.Floor ??
                tableDetails?.floor ??
                tableDetails?.Floor_id ??
                tableDetails?.floor_id;

            return {
                ...item,
                table_id: tableDetails,
                floor_id: floor
            };
        };

        const sourceMappings = mappings.length > 0
            ? mappings.map(normalizeMapping)
            : storeTables.map((table) => ({
                table_id: table,
                floor_id: table.Floor ?? table.floor ?? table.Floor_id ?? table.floor_id
            }));

        return sourceMappings.filter((item) => {
            const tableDetails =
                item?.table_id && typeof item.table_id === 'object'
                    ? item.table_id
                    : item;
            if (!tableDetails) return false;

            const status =
                tableDetails?.table_status ??
                tableDetails?.['Table-Booking-Status_id']?.Name ??
                tableDetails?.['Table-Booking-Status_id'] ??
                tableDetails?.status;
            const normalizedStatus = String(status ?? '').trim().toLowerCase();
            const isAvailable =
                normalizedStatus === '' ||
                normalizedStatus === '1' ||
                normalizedStatus === 'empty' ||
                normalizedStatus === 'available';

            return isAvailable;
        });
    }, [rawTables, rawStoreTables]);

    // Formatted categories list (derived from both category API and active menu items)
    // Formatted categories list (derived from both category API and active menu items)
    const categories = useMemo(() => {
        const categoryMap = new Map();

        // 1. Categories from item types API
        const rawList = Array.isArray(rawCategories?.data)
            ? rawCategories.data
            : Array.isArray(rawCategories)
            ? rawCategories
            : [];
        
        rawList.forEach(type => {
            if (type && type.Status !== false) {
                const id = type.Items_types_id || type._id || type.id;
                const rawName = type.Name || type.name;
                const name = typeof rawName === 'string' ? rawName.trim() : (rawName ? String(rawName).trim() : '');
                if (name) {
                    categoryMap.set(name.toLowerCase(), {
                        id,
                        name,
                        emozi: type.emozi || ''
                    });
                }
            }
        });

        // 2. Categories extracted directly from menu items
        const itemsList = Array.isArray(rawItems?.data)
            ? rawItems.data
            : Array.isArray(rawItems)
            ? rawItems
            : [];

        itemsList.forEach(item => {
            if (item && item.Items_types_id) {
                const cat = item.Items_types_id;
                let id = null;
                let name = '';
                let emozi = '';

                if (typeof cat === 'object' && cat !== null) {
                    id = cat.Items_types_id || cat._id || cat.id;
                    const rawName = cat.Name || cat.name;
                    name = typeof rawName === 'string' ? rawName.trim() : (rawName ? String(rawName).trim() : '');
                    emozi = cat.emozi || '';
                } else {
                    // cat is an ID (number or string)
                    id = cat;
                    const foundCat = rawList.find(c => 
                        (c.Items_types_id || c._id || c.id)?.toString() === String(cat)
                    );
                    if (foundCat) {
                        const rawName = foundCat.Name || foundCat.name;
                        name = typeof rawName === 'string' ? rawName.trim() : (rawName ? String(rawName).trim() : '');
                        emozi = foundCat.emozi || '';
                    }
                }

                if (name && typeof name === 'string' && name.trim()) {
                    const key = name.trim().toLowerCase();
                    if (!categoryMap.has(key)) {
                        categoryMap.set(key, {
                            id,
                            name: name.trim(),
                            emozi
                        });
                    }
                }
            }
        });

        return [{ name: 'All', id: null, emozi: '' }, ...Array.from(categoryMap.values())];
    }, [rawCategories, rawItems]);

    // Filtered menu items by selected category and search query
    const filteredItems = useMemo(() => {
        const itemsList = Array.isArray(rawItems?.data)
            ? rawItems.data
            : Array.isArray(rawItems)
            ? rawItems
            : [];

        let result = itemsList;

        // Filter by category
        if (selectedCategory && selectedCategory !== 'All') {
            const selectedCatLower = String(selectedCategory).trim().toLowerCase();
            const rawList = Array.isArray(rawCategories?.data)
                ? rawCategories.data
                : Array.isArray(rawCategories)
                ? rawCategories
                : [];

            result = result.filter(item => {
                const cat = item?.Items_types_id;
                if (!cat) return false;

                const catId = typeof cat === 'object' && cat !== null 
                    ? (cat.Items_types_id || cat._id || cat.id) 
                    : cat;

                if (selectedCategoryId && String(catId) === String(selectedCategoryId)) {
                    return true;
                }

                let catName = '';
                if (typeof cat === 'object' && cat !== null) {
                    const rawName = cat.Name || cat.name;
                    catName = typeof rawName === 'string' ? rawName.trim() : (rawName ? String(rawName).trim() : '');
                } else {
                    const foundCat = rawList.find(c => 
                        (c.Items_types_id || c._id || c.id)?.toString() === String(cat)
                    );
                    if (foundCat) {
                        const rawName = foundCat.Name || foundCat.name;
                        catName = typeof rawName === 'string' ? rawName.trim() : (rawName ? String(rawName).trim() : '');
                    }
                }

                return catName && catName.toLowerCase() === selectedCatLower;
            });
        }

        // Filter by search query across title, description, code, id, and category
        if (itemSearchTerm && typeof itemSearchTerm === 'string' && itemSearchTerm.trim()) {
            const term = itemSearchTerm.trim().toLowerCase();
            result = result.filter(item => {
                const name = String(item['item-name'] || item.name || item.Title || '');
                const id = String(item.Items_id || item.item_id || '');
                const desc = String(item.details || item.Details || item.description || item.Item_description || '');
                const code = String(item['item-code'] || item.item_code || '');
                const catName = typeof item.Category === 'object' && item.Category !== null
                    ? String(item.Category.Name || item.Category.name || '')
                    : '';
                return (
                    name.toLowerCase().includes(term) ||
                    id.includes(term) ||
                    desc.toLowerCase().includes(term) ||
                    code.toLowerCase().includes(term) ||
                    catName.toLowerCase().includes(term)
                );
            });
        }

        return result;
    }, [rawItems, rawCategories, selectedCategory, selectedCategoryId, itemSearchTerm]);

    // Customer Selection State
    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const [customerSearchTerm, setCustomerSearchTerm] = useState('');
    const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);

    // Dining & Table Selection
    const [diningOption, setDiningOption] = useState(() => initialPosDraft.diningOption ?? null);
    const [selectedFloor, setSelectedFloor] = useState(() => initialPosDraft.selectedFloor ?? null);
    const [selectedTable, setSelectedTable] = useState(() => initialPosDraft.selectedTable ?? null);
    const [showTableSelection, setShowTableSelection] = useState(false);

    // Cart Items State
    const [cartItems, setCartItems] = useState(() => initialPosDraft.cartItems ?? []);
    const [selectedSlot, setSelectedSlot] = useState(() => initialPosDraft.selectedSlot ?? null);

    useEffect(() => {
        const draftItems = initialPosDraft.cartItems ?? [];
        const addonIds = [...new Set(draftItems
            .map(item => getAddonOptionId(item.addonDetails || item))
            .filter(id => id !== undefined && id !== null))];
        if (addonIds.length === 0) return undefined;

        let isCurrent = true;
        const refreshDraftAddons = async () => {
            const details = await Promise.all(addonIds.map(async (addonId) => {
                const response = await addonsService.getAddonById(addonId);
                if (response?.success === false) {
                    throw new Error(response.message || 'Failed to fetch add-on details');
                }
                const addon = response?.data || response;
                if (!addon || typeof addon !== 'object') {
                    throw new Error('The add-on details response was empty');
                }
                return [String(addonId), addon];
            }));
            if (!isCurrent) return;

            const addonDetailsById = new Map(details);
            setCartItems(currentItems => currentItems.map(item => {
                const addonId = getAddonOptionId(item.addonDetails || item);
                const catalogAddon = addonDetailsById.get(String(addonId));
                if (!catalogAddon) return item;
                const mappedAddon = item.addonDetails || {
                    item_Addons_id: item.item_Addons_id
                };
                return {
                    ...item,
                    addonDetails: mergeAddonCatalogDetails(mappedAddon, catalogAddon, addonId)
                };
            }));
        };

        refreshDraftAddons().catch(error => {
            if (!isCurrent) return;
            console.error('Failed to refresh saved POS add-on prices:', error);
            toast.error(t(
                'addonPricesRefreshFailed',
                'Could not refresh saved add-on prices. Remove and add the affected item again.'
            ));
        });

        return () => {
            isCurrent = false;
        };
    }, [initialPosDraft.cartItems, t]);

    // Variant / Addon Selection Modal
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedItem, setSelectedItem] = useState(null);
    const [availableVariants, setAvailableVariants] = useState([]);
    const [availableAddons, setAvailableAddons] = useState([]);
    const [selectedVariant, setSelectedVariant] = useState(null);
    const [selectedAddon, setSelectedAddon] = useState(null);
    const [isLoadingItemDetails, setIsLoadingItemDetails] = useState(false);

    // Submission Status
    const [isSubmitting, setIsSubmitting] = useState(false);
    const orderSubmissionInFlightRef = useRef(false);

    // Customer Dropdown Outside Click Ref
    const customerDropdownRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (customerDropdownRef.current && !customerDropdownRef.current.contains(event.target)) {
                setShowCustomerDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Tab Reset Effect
    useEffect(() => {
        setShowBoxes(false);
        setShowBoxes3(false);
        setDropdownOpen(false);
    }, [selectedTab]);

    useEffect(() => {
        savePosDraft({
            cartItems,
            selectedDining,
            diningOption,
            selectedTable,
            selectedFloor,
            selectedSlot,
        });
    }, [cartItems, selectedDining, diningOption, selectedTable, selectedFloor, selectedSlot]);

    // Dynamic Reactive Totals
    const { subTotal, taxAmount, total, taxBreakdown } = useMemo(() => {
        const totals = calculateCartTotals(
            cartItems,
            taxRate,
            currency,
            taxSetup?.type,
            taxSetupData,
            taxSetup
        );
        return {
            ...totals,
            taxBreakdown: calculatePosTaxBreakdown(cartItems, taxSetupData, taxSetup, currency)
        };
    }, [cartItems, taxRate, currency, taxSetup?.type, taxSetupData, taxSetup]);
    const taxMappingIssues = useMemo(
        () => getPosTaxMappingIssues(cartItems, taxSetupData),
        [cartItems, taxSetupData]
    );

    // Category Select Handler
    const handleCategorySelect = (category) => {
        setSelectedCategory(category.name);
        setSelectedCategoryId(category.id);
        setItemSearchTerm('');
    };

    // Search Handler
    const handleItemSearch = (searchTerm) => {
        setItemSearchTerm(searchTerm);
    };

    // Item Selection for Addons/Variants Modal
    const handleItemClick = async (item) => {
        try {
            setSelectedItem(item);
            setIsModalOpen(true);
            setIsLoadingItemDetails(true);
            setSelectedVariant(null);
            setSelectedAddon(null);

            const itemId = item.Items_id || item.id;
            if (itemId) {
                const options = await getItemOptionsMutation.mutateAsync(itemId);
                setAvailableVariants(options?.variants || []);
                setAvailableAddons(options?.addons || []);
            }
        } catch (error) {
            console.error('Error loading item details:', error);
            toast.error('Failed to load item details');
        } finally {
            setIsLoadingItemDetails(false);
        }
    };

    // Cart Handlers
    const handleAddToCart = () => {
        if (!selectedItem) return;

        const variantDetails = selectedVariant;
        const addonDetails = selectedAddon;

        const itemName = selectedItem.Title || selectedItem['item-name'] || selectedItem.Name || selectedItem.name || 'Dish';
        const itemPrice = Number(selectedItem.Price ?? selectedItem['item-price'] ?? selectedItem.price ?? selectedItem.Net_Price ?? 0);

        const cartItem = {
            item_id: selectedItem.Items_id || selectedItem.id,
            item_Quentry: 1,
            item_size: selectedItem['item-size'] || selectedItem.Size || 'Regular',
            item_status: "Preparing",
            item_Variants_id: getVariantOptionId(variantDetails),
            item_Addons_id: getAddonOptionId(addonDetails),
            itemDetails: {
                ...selectedItem,
                'item-name': itemName,
                'item-price': itemPrice,
                Price: itemPrice,
                Title: itemName
            },
            variantDetails: variantDetails,
            addonDetails: addonDetails,
            cartId: Date.now()
        };

        setCartItems(prev => [...prev, cartItem]);
        setIsModalOpen(false);
        setSelectedItem(null);
        setShowBoxes(true);
        setShowBoxes3(true);
        toast.success('Item added to cart');
    };

    const updateCartItemQuantity = (cartIdOrIndex, newQuantity) => {
        if (newQuantity < 1) return;

        setCartItems(prev =>
            prev.map((item, idx) =>
                (item.cartId === cartIdOrIndex || idx === cartIdOrIndex || item.item_id === cartIdOrIndex)
                    ? { ...item, item_Quentry: newQuantity }
                    : item
            )
        );
    };

    const removeFromCart = (cartIdOrIndex) => {
        setCartItems(prev =>
            prev.filter((item, idx) =>
                item.cartId !== cartIdOrIndex && idx !== cartIdOrIndex
            )
        );
        toast.info('Item removed from cart');
    };

    const clearCart = () => {
        setCartItems([]);
    };

    const handleDiningOptionSelect = (option) => {
        setDiningOption(option);
        setShowTableSelection(option === "Dine in");

        if (option !== "Dine in") {
            setSelectedTable(null);
            setSelectedFloor(null);
        }
    };

    const handleTableSelect = (table) => {
        setSelectedTable(table);
        setShowTableSelection(false);

        // Sync customer table update in API if customer is selected
        if (selectedCustomer && (selectedCustomer.Customer_id || selectedCustomer.id)) {
            const targetTableId = table?.table_id?.Table_id || table?.Table_id || table?.id;
            if (targetTableId) {
                updateCustomerMutation.mutateAsync({
                    id: selectedCustomer.Customer_id || selectedCustomer.id,
                    Customer_id: selectedCustomer.Customer_id || selectedCustomer.id,
                    phone: selectedCustomer.phone,
                    Name: selectedCustomer.Name,
                    DOB: selectedCustomer.DOB ? selectedCustomer.DOB.split('T')[0] : undefined,
                    Table_id: parseInt(targetTableId, 10),
                    Notes: selectedCustomer.Notes || '',
                    Customer_type_id: selectedCustomer.Customer_type_id || 1,
                    Status: selectedCustomer.Status !== undefined ? selectedCustomer.Status : true
                }).catch(err => console.warn('Could not sync customer table in API:', err));
            }
        }
    };

    const handleCreateCustomer = async (customerData) => {
        try {
            return await createCustomerMutation.mutateAsync(customerData);
        } catch (error) {
            console.error('Error creating customer in POS:', error);
            throw error;
        }
    };

    const handleUpdateCustomer = async (customerData) => {
        try {
            return await updateCustomerMutation.mutateAsync(customerData);
        } catch (error) {
            console.error('Error updating customer in POS:', error);
            throw error;
        }
    };

    const handleSendToKitchen = async () => {
        const isValid = validateOrderPrerequisites({
            cartItems,
            customer: selectedCustomer,
            dining: diningOption,
            table: selectedTable,
            toast
        });
        if (!isValid) return;
        if (isKitchenLoading) {
            toast.info(t('kitchenStillLoading', 'Kitchen setup is still loading. Please wait and try again.'));
            return;
        }
        if (!kitchenId) {
            toast.error(t('kitchenMissing', 'No kitchen station is configured. Ask your administrator to set one up before sending orders to the kitchen.'));
            return;
        }
        if (taxMappingIssues.length > 0) {
            toast.error(t('taxMappingError', {
                items: taxMappingIssues.join(', '),
                defaultValue: 'Tax configuration is missing, inactive, or ambiguous for: {{items}}. Assign an active tax to each listed item before creating the order.'
            }));
            return;
        }
        if (orderSubmissionInFlightRef.current) return;

        const resolvedKitchenId = kitchenId;
        const resolvedRestaurantId = restaurantId || undefined;

        const orderPayload = buildPosOrderPayload({
            cartItems,
            selectedCustomer,
            diningOption,
            selectedTable,
            restaurantId: resolvedRestaurantId,
            kitchenId: resolvedKitchenId,
            taxAmount,
            taxBreakdown,
            posType,
            currency
        });
        const orderRequest = preparePosOrderRequest(orderPayload);

        orderSubmissionInFlightRef.current = true;

        try {
            setIsSubmitting(true);
            const response = await createPosOrderMutation.mutateAsync(orderRequest.payload);

            if (response?.success === true) {
                const orderId = response?.data?.POS_Order_id ?? response?.data?.Order_id;
                if (orderId == null || orderId === '') {
                    toast.error(getPosOrderErrorMessage({
                        message: 'The server did not confirm the created order ID.',
                        status: 0
                    }, t), { autoClose: false });
                    return;
                }
                const kitchenResponse = await sendToKitchenMutation.mutateAsync({
                    id: orderId,
                    items: orderPayload.items.map(item => ({
                        item_id: item.item_id,
                        item_note: item.notes || ''
                    }))
                });
                if (kitchenResponse?.success === false) {
                    toast.error(getPosOrderErrorMessage(kitchenResponse, t), { autoClose: false });
                    return;
                }
                const totalVal = total;
                toast.success(`Order #${orderId} created successfully!`);
                toast.info(`Total: ${formatCurrency(totalVal, currency)}`);
                resetPOS();
            } else {
                toast.error(getPosOrderErrorMessage(response, t), { autoClose: false });
            }
        } catch (error) {
            console.error('Error creating order:', error);
            toast.error(getPosOrderErrorMessage(error, t), { autoClose: false });
        } finally {
            orderSubmissionInFlightRef.current = false;
            setIsSubmitting(false);
        }
    };

    const resetPOS = () => {
        clearPosDraft();
        clearPosOrderRequest();
        setCartItems([]);
        setSelectedDining(null);
        setSelectedCustomer(null);
        setCustomerSearchTerm('');
        setShowCustomerDropdown(false);
        setDiningOption(null);
        setSelectedTable(null);
        setSelectedFloor(null);
        setSelectedSlot(null);
        setSelectedCategory('All');
        setSelectedCategoryId(null);
        setItemSearchTerm('');
        setShowTableSelection(false);
        setShowBoxes(false);
        setShowBoxes3(false);
        setDropdownOpen(false);
    };

    const handleDropdownToggle = (isOpen) => {
        setDropdownOpen(isOpen);
        if (isOpen) setSelectedDining(null);
    };

    const filteredCustomers = useMemo(() => {
        const rawList = Array.isArray(customers?.data)
            ? customers.data
            : Array.isArray(customers)
            ? customers
            : [];
        const term = String(customerSearchTerm || '').trim().toLowerCase();
        if (!term) return rawList;
        return rawList.filter(customer =>
            String(customer?.Name || '').toLowerCase().includes(term) ||
            String(customer?.phone || '').includes(term)
        );
    }, [customers, customerSearchTerm]);

    // Initial Loading Skeleton Status
    const isInitialLoading = isRestaurantLoading || isItemsLoading;

    const retrySetupData = () => Promise.all([
        refetchKitchenStations(),
        refetchFloors(),
        refetchCustomers()
    ]);

    return {
        // Tab & Mode
        selectedTab,
        setSelectedTab,
        viewMode,
        setViewMode,
        posType,
        setPosType,
        showBoxes,
        setShowBoxes,
        showBoxes3,
        setShowBoxes3,
        dropdownOpen,
        selectedDining,
        setSelectedDining,
        handleDropdownToggle,

        // Modals
        isQrMenuOrdersOpen,
        setIsQrMenuOrdersOpen,
        isNotesListOpen,
        setIsNotesListOpen,

        // Data & Filters
        categories,
        selectedCategory,
        selectedCategoryId,
        itemSearchTerm,
        handleCategorySelect,
        handleItemSearch,
        filteredItems,
        restaurantObj,
        isStoreConfigured,
        hasMenuItems: menuItemsList.length > 0,
        registerLoadError,
        hasRegisterPermissionError,
        retryRegisterLoad,
        isRetryingRegisterLoad: isItemsFetching,
        kitchenStationsList,
        isKitchenLoading,
        isKitchenError,
        kitchenError,
        isKitchenFetched,
        floors,
        isFloorsLoading,
        isFloorsError,
        floorsError,
        areFloorsFetched,
        filteredCustomers,
        isCustomersLoading,
        isCustomersError,
        customersError,
        areCustomersFetched,
        retrySetupData,
        isRetryingSetupData: isKitchenFetching || areFloorsFetching || areCustomersFetching,
        tables,
        restaurantData,
        taxSetup,
        taxSetupData,
        currency,
        isInitialLoading,

        // Customer
        selectedCustomer,
        setSelectedCustomer,
        customerSearchTerm,
        setCustomerSearchTerm,
        showCustomerDropdown,
        setShowCustomerDropdown,
        customerDropdownRef,
        handleCreateCustomer,
        handleUpdateCustomer,

        // Dining & Table
        diningOption,
        setDiningOption,
        selectedFloor,
        setSelectedFloor,
        selectedTable,
        setSelectedTable,
        selectedSlot,
        setSelectedSlot,
        showTableSelection,
        setShowTableSelection,
        handleDiningOptionSelect,
        handleTableSelect,

        // Cart & Calculation
        cartItems,
        setCartItems,
        subTotal,
        taxAmount,
        taxBreakdown,
        taxMappingIssues,
        taxRate,
        total,
        handleAddToCart,
        updateCartItemQuantity,
        removeFromCart,
        clearCart,

        // Item Detail Modal
        isModalOpen,
        setIsModalOpen,
        selectedItem,
        setSelectedItem,
        availableVariants,
        availableAddons,
        selectedVariant,
        setSelectedVariant,
        selectedAddon,
        setSelectedAddon,
        isLoadingItemDetails,
        handleItemClick,

        // Order Submission
        isSubmitting,
        handleSendToKitchen,
        resetPOS,
        kitchenStationsList,
        kitchenId,
        restaurantId
    };
};

export default usePosWorkflow;
