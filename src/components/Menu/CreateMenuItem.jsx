import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import MenuItemForm from '../Settings/MenuItems/MenuItemForm';
import CategoriesView from '../Settings/CategoriesView';
import AddVariantModal from '../Settings/MenuItems/AddVariantModal';
import AddAddonModal from '../Settings/MenuItems/AddAddonModal';
import ConfirmDialog from '../common/ConfirmDialog';
import { useMenuItems } from '../../hooks/queries/useMenuItems';
import { useVariants } from '../../hooks/queries/useVariants';
import { useAddons } from '../../hooks/queries/useAddons';
import { useCategories } from '../../hooks/queries/useCategories';
import { useTaxSetup } from '../../hooks/queries/useTaxSetup';
import { POS_KEYS } from '../../utils/queryKeys';
import { IMAGE_BASE_URL } from '../../services/fileUploadService';

const CreateMenuItem = () => {
    const { t } = useTranslation('settings');
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const location = useLocation();

    // Determine return destination (e.g. /dashboard/pos or /dashboard/menuitems)
    const returnUrl = location.state?.from || '/dashboard/menuitems';

    // Form States
    const [formData, setFormData] = useState({
        itemName: '',
        itemCode: '',
        prepTime: '',
        itemSize: 'Medium',
        itemPrice: '',
        price: '',
        itemQuantity: 1,
        itemStockQuantity: '',
        currentStock: '',
        lowStockAlert: '',
        details: '',
        itemsTypesId: '',
        taxId: 'none',
        emozi: '🍕',
        image: '',
        allergens: [],
        dietaryTags: [],
        Status: true,
        trackStock: true
    });

    const [selectedVariants, setSelectedVariants] = useState([]);
    const [selectedAddons, setSelectedAddons] = useState([]);
    const [showVariants, setShowVariants] = useState(false);
    const [showAddons, setShowAddons] = useState(false);
    const [isSavingItem, setIsSavingItem] = useState(false);
    const [showCategories, setShowCategories] = useState(false);

    // Modal States
    const [showVariantModal, setShowVariantModal] = useState(false);
    const [showAddonModal, setShowAddonModal] = useState(false);
    const [newVariant, setNewVariant] = useState({ name: '', price: '' });
    const [newAddon, setNewAddon] = useState({ name: '', price: '' });
    const [editingVariant, setEditingVariant] = useState(null);
    const [editingAddon, setEditingAddon] = useState(null);
    const [variantToManage, setVariantToManage] = useState(null);
    const [addonToDelete, setAddonToDelete] = useState(null);
    const [isCreatingVariant, setIsCreatingVariant] = useState(false);
    const [isCreatingAddon, setIsCreatingAddon] = useState(false);

    // Hooks
    const { createMenuItem } = useMenuItems();
    const { getVariants, getVariantById, createVariant, updateVariant, deleteVariant } = useVariants();
    const { getAddons, getAddonById, createAddon, updateAddon, deleteAddon } = useAddons();
    const { getCategories } = useCategories();
    const { data: taxData = [] } = useTaxSetup();

    const availableVariants = getVariants.data || [];
    const availableAddons = getAddons.data || [];
    const availableCategories = Array.isArray(getCategories.data) ? getCategories.data : [];
    const activeCategories = availableCategories.filter(category => category?.Status !== false);

    // Resolve image to a full URL for the API
    const resolveImageUrl = (image) => {
        if (!image) return '';
        if (image.startsWith('http')) return image;
        return `${IMAGE_BASE_URL}${image}`;
    };

    const handleSave = async (e) => {
        if (e && e.preventDefault) e.preventDefault();

        // ---- Validation ----
        if (!formData.itemName || !formData.itemName.trim()) {
            return toast.error(t('menuItems.messages.titleRequired', 'Title is required'));
        }
        if (!formData.itemPrice && !formData.price) {
            return toast.error(t('menuItems.messages.priceRequired', 'Price is required'));
        }
        if (!formData.itemsTypesId) {
            return toast.error(
                activeCategories.length === 0
                    ? t('menuItems.noActiveCategories', 'No active categories found. Create a category before saving this menu item.')
                    : t('menuItems.messages.categoryRequired', 'Category is required')
            );
        }

        setIsSavingItem(true);
        try {
            const catId = parseInt(formData.itemsTypesId, 10);
            const finalPrice = parseFloat(formData.price || formData.itemPrice) || 0;
            const netPrice = parseFloat(formData.itemPrice || formData.price) || 0;
            const stockQty = parseInt(formData.currentStock || formData.itemStockQuantity, 10) || 0;

            const payload = {
                Items_types_id: catId,
                Emozi: formData.emozi || '🍕',
                image: resolveImageUrl(formData.image),
                Title: formData.itemName.trim(),
                'item-code': formData.itemCode.trim() || `ITEM-${Date.now().toString().slice(-6)}`,
                prep_time: formData.prepTime === '' ? '' : Number(formData.prepTime),
                Description: formData.details || '',
                Net_Price: netPrice,
                Price: finalPrice,
                'item-quantity': parseInt(formData.itemQuantity, 10) || 1,
                'item-stock-quantity': stockQty,
                trackStock: Boolean(formData.trackStock),
                lowStockAlert: parseInt(formData.lowStockAlert, 10) || 0,
                currentStock: stockQty,
                Allergens: Array.isArray(formData.allergens) ? formData.allergens : [],
                DietaryTags: Array.isArray(formData.dietaryTags) ? formData.dietaryTags : [],
                Variants: selectedVariants,
                Addons: selectedAddons,
                Status: formData.Status !== false
            };

            // Tax: only send a numeric id (server ignores otherwise)
            if (formData.taxId && formData.taxId !== 'none' && /^\d+$/.test(String(formData.taxId))) {
                payload.Tax_id = parseInt(formData.taxId, 10);
            }

            // Single create call — server persists Variants/Addons automatically
            await createMenuItem.mutateAsync(payload);

            // Invalidate caches across the dashboard so POS and Menu update instantly
            await Promise.allSettled([
                queryClient.invalidateQueries({ queryKey: [POS_KEYS.POS_ITEMS] }),
                queryClient.invalidateQueries({ queryKey: ['pos-items'] }),
                queryClient.invalidateQueries({ queryKey: ['MENU_ITEMS'] }),
                queryClient.invalidateQueries({ queryKey: ['CATEGORIES'] }),
                queryClient.invalidateQueries({ queryKey: ['categories'] }),
            ]);

            toast.success(t('menuItems.messages.dishCreatedSuccess', 'Dish created successfully!'));
            navigate(returnUrl);
        } catch (error) {
            console.error('Failed to create item:', error);
            toast.error(error.message || t('menuItems.messages.dishCreatedError', 'Failed to create dish'));
        } finally {
            setIsSavingItem(false);
        }
    };

    const resetVariantModal = () => {
        setShowVariantModal(false);
        setNewVariant({ name: '', price: '' });
        setEditingVariant(null);
    };

    const handleEditVariant = async (variant) => {
        const variantId = variant.item_Variants_id;
        if (!variantId) {
            toast.error(t('menuItems.messages.variantFetchError'));
            return;
        }

        try {
            const details = await getVariantById.mutateAsync(variantId);
            const editVariant = { ...variant, ...details, item_Variants_id: variantId };
            setEditingVariant(editVariant);
            setNewVariant({
                name: editVariant.Variants || '',
                price: editVariant.prices === undefined ? '' : String(editVariant.prices)
            });
            setShowVariantModal(true);
        } catch (error) {
            toast.error(error.message || t('menuItems.messages.variantFetchError'));
        }
    };

    const handleSaveVariant = () => {
        if (!newVariant.name.trim() || newVariant.price === '' || !Number.isFinite(Number(newVariant.price)) || Number(newVariant.price) < 0) {
            toast.error(t('menuItems.messages.fillVariantFields', 'Please fill all variant fields'));
            return;
        }
        setIsCreatingVariant(true);
        const variantData = {
            Variants: newVariant.name.trim(),
            prices: Number(newVariant.price)
        };
        const saveMutation = editingVariant ? updateVariant : createVariant;
        const payload = editingVariant
            ? { id: editingVariant.item_Variants_id, ...variantData }
            : { ...variantData, Status: true };

        saveMutation.mutate(payload, {
            onSuccess: (data) => {
                resetVariantModal();
                const variantId = data?.item_Variants_id || data?.id;
                if (!editingVariant && variantId) {
                    setSelectedVariants(prev => prev.some(id => String(id) === String(variantId)) ? prev : [...prev, variantId]);
                }
            },
            onSettled: () => setIsCreatingVariant(false)
        });
    };

    const handleManageVariant = (variant, action) => {
        setVariantToManage({ variant, action });
    };

    const confirmManageVariant = () => {
        const variantId = variantToManage?.variant?.item_Variants_id;
        if (!variantId) return;

        const mutation = variantToManage.action === 'disable' ? updateVariant : deleteVariant;
        const payload = variantToManage.action === 'disable'
            ? { id: variantId, Status: false }
            : variantId;

        mutation.mutate(payload, {
            onSuccess: () => {
                setSelectedVariants(prev => prev.filter(id => String(id) !== String(variantId)));
                setVariantToManage(null);
            }
        });
    };

    const resetAddonModal = () => {
        setShowAddonModal(false);
        setNewAddon({ name: '', price: '' });
        setEditingAddon(null);
    };

    const handleEditAddon = async (addon) => {
        const addonId = addon.item_Addons_id;
        if (!addonId) {
            toast.error(t('menuItems.messages.addonFetchError'));
            return;
        }

        try {
            const addonDetails = await getAddonById.mutateAsync(addonId);
            const editAddon = { ...addon, ...addonDetails, item_Addons_id: addonId };
            setEditingAddon(editAddon);
            setNewAddon({
                name: editAddon.Addons || '',
                price: editAddon.prices === undefined ? '' : String(editAddon.prices)
            });
            setShowAddonModal(true);
        } catch (error) {
            toast.error(error.message || t('menuItems.messages.addonFetchError'));
        }
    };

    const handleSaveAddon = () => {
        if (!newAddon.name.trim() || !newAddon.price || !Number.isFinite(Number(newAddon.price))) {
            toast.error(t('menuItems.messages.fillAddonFields', 'Please fill all addon fields'));
            return;
        }
        setIsCreatingAddon(true);
        const addonData = {
            Addons: newAddon.name.trim(),
            prices: parseFloat(newAddon.price)
        };
        const saveMutation = editingAddon ? updateAddon : createAddon;
        const payload = editingAddon
            ? { id: editingAddon.item_Addons_id, ...addonData }
            : { ...addonData, Status: true };

        saveMutation.mutate(payload, {
            onSuccess: (data) => {
                resetAddonModal();
                const newAddonId = data?.item_Addons_id || data?.id;
                if (!editingAddon && newAddonId) {
                    setSelectedAddons(prev => [...prev, newAddonId]);
                }
            },
            onSettled: () => setIsCreatingAddon(false)
        });
    };

    const confirmDeleteAddon = () => {
        const addonId = addonToDelete?.item_Addons_id;
        if (!addonId) return;

        deleteAddon.mutate(addonId, {
            onSuccess: () => {
                setSelectedAddons(prev => prev.filter(id => String(id) !== String(addonId)));
                setAddonToDelete(null);
            }
        });
    };

    const handleClose = () => {
        navigate(returnUrl);
    };

    if (showCategories) {
        return <CategoriesView onBack={() => setShowCategories(false)} />;
    }

    return (
        <div className="bg-transparent min-h-screen pb-20 font-poppins px-4 sm:px-6">
            <MenuItemForm
                formData={formData}
                setFormData={setFormData}
                isLoading={isSavingItem}
                availableCategories={availableCategories}
                isLoadingCategories={getCategories.isLoading}
                isCategoriesError={getCategories.isError}
                onManageCategories={() => setShowCategories(true)}
                onRetryCategories={getCategories.refetch}
                availableVariants={availableVariants}
                availableAddons={availableAddons}
                isLoadingVariantDetails={getVariantById.isPending}
                isLoadingAddonDetails={getAddonById.isPending}
                selectedVariants={selectedVariants}
                selectedAddons={selectedAddons}
                showVariants={showVariants}
                setShowVariants={setShowVariants}
                showAddons={showAddons}
                setShowAddons={setShowAddons}
                setShowVariantModal={setShowVariantModal}
                setShowAddonModal={setShowAddonModal}
                handleToggleVariant={(id) => setSelectedVariants(prev => prev.some(v => String(v) === String(id)) ? prev.filter(v => String(v) !== String(id)) : [...prev, id])}
                handleToggleAddon={(id) => setSelectedAddons(prev => prev.includes(id) ? prev.filter(v => v !== id) : [...prev, id])}
                handleEditVariant={handleEditVariant}
                handleManageVariant={handleManageVariant}
                handleEditAddon={handleEditAddon}
                handleDeleteAddon={setAddonToDelete}
                handleSave={handleSave}
                onBack={handleClose}
            />

            <AddVariantModal
                isOpen={showVariantModal}
                onClose={resetVariantModal}
                newVariant={newVariant}
                setNewVariant={setNewVariant}
                onSave={handleSaveVariant}
                isLoading={isCreatingVariant || getVariantById.isPending || updateVariant.isPending}
                editingVariant={editingVariant}
            />

            <AddAddonModal
                isOpen={showAddonModal}
                onClose={resetAddonModal}
                newAddon={newAddon}
                setNewAddon={setNewAddon}
                onSave={handleSaveAddon}
                isLoading={isCreatingAddon || updateAddon.isPending}
                editingAddon={editingAddon}
            />

            <ConfirmDialog
                isOpen={Boolean(variantToManage)}
                onClose={() => setVariantToManage(null)}
                onConfirm={confirmManageVariant}
                title={t(variantToManage?.action === 'disable' ? 'menuItems.disableVariantTitle' : 'menuItems.deleteVariantTitle')}
                subtitle={t(variantToManage?.action === 'disable' ? 'menuItems.disableVariantConfirmation' : 'menuItems.deleteVariantConfirmation')}
                confirmText={t(variantToManage?.action === 'disable' ? 'menuItems.disableVariant' : 'menuItems.deleteVariant')}
                isLoading={updateVariant.isPending || deleteVariant.isPending}
            />

            <ConfirmDialog
                isOpen={Boolean(addonToDelete)}
                onClose={() => setAddonToDelete(null)}
                onConfirm={confirmDeleteAddon}
                title={t('menuItems.deleteAddonTitle')}
                subtitle={t('menuItems.deleteAddonConfirmation')}
                confirmText={t('menuItems.deleteAddon')}
                isLoading={deleteAddon.isPending}
            />
        </div>
    );
};

export default CreateMenuItem;