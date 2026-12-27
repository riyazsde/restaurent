import React, { useRef, useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { FaEdit, FaTrash } from 'react-icons/fa';
import { FiSlash, FiUpload, FiX } from 'react-icons/fi';
import { MdKeyboardArrowDown, MdKeyboardArrowUp } from 'react-icons/md';
import { toast } from 'react-toastify';
import { IMAGE_BASE_URL } from '../../../services/fileUploadService';
import { useUploadStoreImage } from '../../../hooks/queries/useStore';
import { useRestaurant } from '../../../hooks/queries/usePos';
import { useTaxSetup } from '../../../hooks/queries/useTaxSetup';
import { isTaxSetupActive } from '../../POS/utils/posHelpers';
import { resolveCurrencySymbol } from '../../../utils/currencyUtils';

const DEFAULT_ALLERGENS = ['Milk', 'Nuts', 'Soya', 'Gluten', 'Egg'];
const DEFAULT_DIETARY_TAGS = [
    { name: 'Non-Vegetarian', color: 'text-green-700 bg-green-100 border-green-300' },
    { name: 'High Protein', color: 'text-green-700 bg-green-100 border-green-300' },
    { name: 'Gluten Free', color: 'text-green-700 bg-green-100 border-green-300' },
    { name: 'Jain Friendly', color: 'text-green-700 bg-green-100 border-green-300' }
];

const MenuItemForm = ({
    formData,
    setFormData,
    editingItem,
    isLoading,
    isLoadingMappedItems,
    isLoadingVariantDetails = false,
    isLoadingAddonDetails = false,
    showVariants,
    setShowVariants,
    showAddons,
    setShowAddons,
    availableVariants = [],
    availableAddons,
    availableCategories = [],
    isLoadingCategories = false,
    isCategoriesError = false,
    onManageCategories,
    onRetryCategories,
    selectedVariants,
    selectedAddons,
    handleToggleVariant,
    handleEditVariant,
    handleManageVariant,
    handleToggleAddon,
    handleEditAddon,
    handleDeleteAddon,
    setShowVariantModal,
    setShowAddonModal,
    handleSave,
    onBack
}) => {
    const { t } = useTranslation('settings');
    const { data: restaurantData } = useRestaurant();
    const { data: taxData = [] } = useTaxSetup();
    const currencySymbol = resolveCurrencySymbol(restaurantData?.currency);
    const fileInputRef = useRef(null);
    const uploadImageMutation = useUploadStoreImage();
    const isUploading = uploadImageMutation.isPending;
    const [customTagType, setCustomTagType] = useState(null);
    const [customTagValue, setCustomTagValue] = useState('');
    const [customTagError, setCustomTagError] = useState('');
    const activeCategories = useMemo(
        () => availableCategories.filter(category => category?.Status !== false),
        [availableCategories]
    );
    const allergenOptions = useMemo(
        () => [...new Set([...DEFAULT_ALLERGENS, ...(Array.isArray(formData.allergens) ? formData.allergens : [])])],
        [formData.allergens]
    );
    const dietaryTagOptions = useMemo(() => {
        const options = [...DEFAULT_DIETARY_TAGS];
        (Array.isArray(formData.dietaryTags) ? formData.dietaryTags : []).forEach((name) => {
            if (!options.some((tag) => tag.name.toLowerCase() === String(name).toLowerCase())) {
                options.push({ name, color: 'text-green-700 bg-green-100 border-green-300' });
            }
        });
        return options;
    }, [formData.dietaryTags]);

    const openCustomTagForm = (type) => {
        setCustomTagType(type);
        setCustomTagValue('');
        setCustomTagError('');
    };

    const handleAddCustomTag = () => {
        const value = customTagValue.trim();
        if (!customTagType || !value) return;

        const fieldName = customTagType === 'allergen' ? 'allergens' : 'dietaryTags';
        const defaultValues = customTagType === 'allergen'
            ? DEFAULT_ALLERGENS
            : DEFAULT_DIETARY_TAGS.map((tag) => tag.name);
        const existingValues = [
            ...defaultValues,
            ...(Array.isArray(formData[fieldName]) ? formData[fieldName] : [])
        ];
        if (existingValues.some((existing) => String(existing).toLowerCase() === value.toLowerCase())) {
            setCustomTagError(t('menuItems.form.duplicateTag', 'This tag already exists.'));
            return;
        }

        setFormData((previous) => ({
            ...previous,
            [fieldName]: [...(Array.isArray(previous[fieldName]) ? previous[fieldName] : []), value]
        }));
        setCustomTagType(null);
        setCustomTagValue('');
        setCustomTagError('');
    };

    useEffect(() => {
        if (activeCategories.length > 0) {
            const hasValidSelection = activeCategories.some(c =>
                String(c.Items_types_id ?? c.id) === String(formData.itemsTypesId)
            );
            if (!hasValidSelection) {
                const defaultCat = activeCategories[0];
                if (defaultCat) {
                    setFormData(prev => ({
                        ...prev,
                        itemsTypesId: String(defaultCat.Items_types_id ?? defaultCat.id)
                    }));
                }
            }
        } else if (!isLoadingCategories && !isCategoriesError && formData.itemsTypesId) {
            setFormData(prev => ({ ...prev, itemsTypesId: '' }));
        }
    }, [activeCategories, formData.itemsTypesId, isLoadingCategories, isCategoriesError, setFormData]);

    const handleFileSelect = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Validate file type
        if (!file.type.startsWith('image/')) {
            toast.error('Please select an image file');
            return;
        }

        // Validate file size (max 10MB)
        if (file.size > 10 * 1024 * 1024) {
            toast.error('File size must be less than 10MB');
            return;
        }

        try {
            const response = await uploadImageMutation.mutateAsync(file);
            if (response && (response.success || response.data)) {
                const imgData = response.data || response;
                // Store only the tail part (serverfile) using functional update to preserve current form state
                setFormData(prev => ({
                    ...prev,
                    image: imgData.serverfile || imgData.filename || imgData
                }));
                toast.success('Image uploaded successfully');
            } else {
                toast.error('Failed to upload image');
            }
        } catch (error) {
            toast.error(error.message || 'Failed to upload image');
            console.error('Upload error:', error);
        } finally {
            // Reset file input
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        }
    };

    const getImageUrl = (imageTail) => {
        if (!imageTail) return '';
        if (imageTail.startsWith('http')) return imageTail;
        return `${IMAGE_BASE_URL}${imageTail}`;
    };

    return (
        <div className="max-w-4xl mx-auto font-poppins w-full pt-2 pb-12">
            {onBack && (
                <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={onBack}
                            className="text-2xl md:text-[32px] font-bold text-black hover:opacity-80 transition-opacity cursor-pointer"
                        >
                            {t('menuItems.title', 'Menu')}
                        </button>
                        <span className="text-2xl font-semibold text-black">›</span>
                        <h2 className="text-2xl md:text-[32px] font-bold text-black">
                            {editingItem ? t('menuItems.editItem', 'Edit Dishes') : t('menuItems.createItem', 'Create Dishes')}
                        </h2>
                    </div>
                    <button
                        type="button"
                        onClick={onBack}
                        className="p-2.5 rounded-full bg-gray-50 hover:bg-gray-200 text-gray-500 transition-colors cursor-pointer shadow-xs"
                        title={t('common.close', 'Close')}
                    >
                        <FiX size={20} />
                    </button>
                </div>
            )}
            <div className="space-y-6">
                {/* Title */}
                <div className="space-y-2">
                    <label className="text-gray-500 font-medium text-lg">Title</label>
                    <div className="relative p-[1.5px] rounded-xl overflow-hidden group">
                        <div className="absolute inset-0 bg-gradient-to-b from-[#6A1B9A] to-[#D32F2F] opacity-70 group-hover:opacity-100 transition-opacity"></div>
                        <div className="relative bg-gradient-to-br from-[#fcf6fc] to-[#fdf2f2] rounded-[10.5px] px-5 py-3">
                            <input
                                type="text"
                                value={formData.itemName}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    setFormData(prev => ({ ...prev, itemName: val }));
                                }}
                                className="w-full bg-transparent text-black font-medium focus:outline-none"
                                placeholder="BBQ Chicken"
                            />
                        </div>
                    </div>
                </div>

                {/* Product identification and preparation */}
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    <div className="space-y-2">
                        <label htmlFor="menu-item-sku" className="text-gray-500 font-medium text-lg">
                            {t('menuItems.form.productCode', 'Product Code / SKU')}
                        </label>
                        <div className="relative p-[1.5px] rounded-xl overflow-hidden group">
                            <div className="absolute inset-0 bg-gradient-to-b from-[#6A1B9A] to-[#D32F2F] opacity-70 group-hover:opacity-100 transition-opacity"></div>
                            <div className="relative bg-gradient-to-br from-[#fcf6fc] to-[#fdf2f2] rounded-[10.5px] px-5 py-3">
                                <input
                                    id="menu-item-sku"
                                    type="text"
                                    value={formData.itemCode || ''}
                                    onChange={(event) => {
                                        const value = event.target.value;
                                        setFormData((previous) => ({ ...previous, itemCode: value }));
                                    }}
                                    maxLength={80}
                                    className="w-full bg-transparent text-black font-medium focus:outline-none"
                                    placeholder={t('menuItems.form.productCodePlaceholder', 'Enter a SKU')}
                                />
                            </div>
                        </div>
                    </div>
                    <div className="space-y-2">
                        <label htmlFor="menu-item-preparation-time" className="text-gray-500 font-medium text-lg">
                            {t('menuItems.form.preparationTime', 'Preparation Time (min)')}
                        </label>
                        <div className="relative p-[1.5px] rounded-xl overflow-hidden group">
                            <div className="absolute inset-0 bg-gradient-to-b from-[#6A1B9A] to-[#D32F2F] opacity-70 group-hover:opacity-100 transition-opacity"></div>
                            <div className="relative bg-gradient-to-br from-[#fcf6fc] to-[#fdf2f2] rounded-[10.5px] px-5 py-3">
                                <input
                                    id="menu-item-preparation-time"
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={formData.prepTime ?? ''}
                                    onChange={(event) => {
                                        const value = event.target.value;
                                        setFormData((previous) => ({ ...previous, prepTime: value }));
                                    }}
                                    className="w-full bg-transparent text-black font-medium focus:outline-none"
                                    placeholder={t('menuItems.form.preparationTimePlaceholder', 'e.g. 15')}
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Description */}
                <div className="space-y-2">
                    <label className="text-gray-500 font-medium text-lg">Description (Max Characters)</label>
                    <div className="relative p-[1.5px] rounded-xl overflow-hidden group">
                        <div className="absolute inset-0 bg-gradient-to-b from-[#6A1B9A] to-[#D32F2F] opacity-70 group-hover:opacity-100 transition-opacity"></div>
                        <div className="relative bg-gradient-to-br from-[#fcf6fc] to-[#fdf2f2] rounded-[10.5px] px-5 py-3">
                            <textarea
                                value={formData.details || ''}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    setFormData(prev => ({ ...prev, details: val }));
                                }}
                                rows={4}
                                className="w-full bg-transparent text-black font-medium focus:outline-none resize-none leading-relaxed"
                                placeholder="A crispy, thin-crust pizza topped with homemade basil pesto..."
                            />
                        </div>
                    </div>
                </div>

                {/* Allergen & Dietary Information */}
                <div className="space-y-2">
                    <label className="text-gray-500 font-medium text-lg">
                        {t('menuItems.form.allergenDietaryTitle', 'Allergen & Dietary Information')}
                    </label>
                    <div className="relative p-[1.5px] rounded-xl overflow-hidden group">
                        <div className="absolute inset-0 bg-gradient-to-b from-[#6A1B9A] to-[#D32F2F] opacity-70 group-hover:opacity-100 transition-opacity"></div>
                        <div className="relative bg-gradient-to-br from-[#fcf6fc] to-[#fdf2f2] rounded-[10.5px] px-5 py-4 space-y-4">
                            
                            <div className="flex items-center gap-4 flex-wrap">
                                <span className="text-black font-semibold min-w-[120px]">
                                    {t('menuItems.form.allergens', 'Allergens')}
                                </span>
                                {allergenOptions.map(allergen => (
                                    <button 
                                        type="button"
                                        key={allergen}
                                        aria-pressed={(formData.allergens || []).includes(allergen)}
                                        onClick={(e) => {
                                            e.preventDefault();
                                            setFormData(prev => {
                                                const current = prev.allergens || [];
                                                const updated = current.includes(allergen) ? current.filter(a => a !== allergen) : [...current, allergen];
                                                return { ...prev, allergens: updated };
                                            });
                                        }}
                                        className={`px-4 py-1.5 rounded-md border text-sm font-medium transition-colors ${
                                            (formData.allergens || []).includes(allergen)
                                                ? 'bg-[#E1BEE7] border-[#AB47BC] text-[#4A148C]'
                                                : 'bg-transparent border-[#E1BEE7] text-[#8E24AA] hover:bg-[#F3E5F5]'
                                        }`}
                                    >
                                        {allergen}
                                    </button>
                                ))}
                                <button
                                    type="button"
                                    onClick={() => openCustomTagForm('allergen')}
                                    className="px-4 py-1.5 bg-white rounded-md text-gray-600 text-sm font-medium shadow-sm border border-gray-100 hover:bg-gray-50"
                                >
                                    + {t('menuItems.form.addAllergen', 'Add allergen')}
                                </button>
                            </div>

                            <div className="flex items-center gap-4 flex-wrap">
                                <span className="text-black font-semibold min-w-[120px]">
                                    {t('menuItems.form.dietaryTags', 'Dietary Tags')}
                                </span>
                                {dietaryTagOptions.map(tag => (
                                    <button 
                                        type="button"
                                        key={tag.name}
                                        aria-pressed={(formData.dietaryTags || []).includes(tag.name)}
                                        onClick={(e) => {
                                            e.preventDefault();
                                            setFormData(prev => {
                                                const current = prev.dietaryTags || [];
                                                const updated = current.includes(tag.name) ? current.filter(t => t !== tag.name) : [...current, tag.name];
                                                return { ...prev, dietaryTags: updated };
                                            });
                                        }}
                                        className={`px-4 py-1.5 rounded-md border text-sm font-medium transition-colors ${
                                            (formData.dietaryTags || []).includes(tag.name)
                                                ? tag.color
                                                : 'bg-transparent border-green-200 text-green-600 hover:bg-green-50'
                                        }`}
                                    >
                                        {tag.name}
                                    </button>
                                ))}
                                <button
                                    type="button"
                                    onClick={() => openCustomTagForm('dietary')}
                                    className="px-4 py-1.5 bg-white rounded-md text-gray-600 text-sm font-medium shadow-sm border border-gray-100 hover:bg-gray-50"
                                >
                                    + {t('menuItems.form.addDietaryTag', 'Add dietary tag')}
                                </button>
                            </div>

                            {customTagType && (
                                <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
                                    <div className="min-w-0 flex-1">
                                        <label htmlFor="menu-item-custom-tag" className="sr-only">
                                            {customTagType === 'allergen'
                                                ? t('menuItems.form.newAllergen', 'New allergen')
                                                : t('menuItems.form.newDietaryTag', 'New dietary tag')}
                                        </label>
                                        <input
                                            id="menu-item-custom-tag"
                                            type="text"
                                            value={customTagValue}
                                            onChange={(event) => {
                                                setCustomTagValue(event.target.value);
                                                setCustomTagError('');
                                            }}
                                            onKeyDown={(event) => {
                                                if (event.key === 'Enter') {
                                                    event.preventDefault();
                                                    handleAddCustomTag();
                                                }
                                            }}
                                            maxLength={60}
                                            autoFocus
                                            className="w-full rounded-md border border-purple-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-300"
                                            placeholder={customTagType === 'allergen'
                                                ? t('menuItems.form.newAllergen', 'New allergen')
                                                : t('menuItems.form.newDietaryTag', 'New dietary tag')}
                                        />
                                        {customTagError && (
                                            <p className="mt-1 text-xs text-red-700" role="alert">{customTagError}</p>
                                        )}
                                    </div>
                                    <div className="flex gap-2">
                                        <button
                                            type="button"
                                            onClick={handleAddCustomTag}
                                            disabled={!customTagValue.trim() || isLoading}
                                            className="rounded-md bg-purple-700 px-3 py-2 text-sm font-semibold text-white hover:bg-purple-800 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            {t('menuItems.form.saveTag', 'Add')}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setCustomTagType(null)}
                                            className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                                        >
                                            {t('menuItems.form.cancelTag', 'Cancel')}
                                        </button>
                                    </div>
                                </div>
                            )}

                        </div>
                    </div>
                </div>

                {/* Availability & Stock */}
                <div className="space-y-2">
                    <label className="text-gray-500 font-medium text-lg">Availability & Stock</label>
                    <div className="relative p-[1.5px] rounded-xl overflow-hidden group">
                        <div className="absolute inset-0 bg-gradient-to-b from-[#6A1B9A] to-[#D32F2F] opacity-70 group-hover:opacity-100 transition-opacity"></div>
                        <div className="relative bg-gradient-to-br from-[#fcf6fc] to-[#fdf2f2] rounded-[10.5px] px-5 py-4">
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 items-center">
                                
                                <div className="space-y-2">
                                    <span className="text-black font-semibold block text-sm">Availability</span>
                                    <div className="flex items-center gap-2">
                                        <button 
                                            onClick={(e) => {
                                                e.preventDefault();
                                                setFormData(prev => ({ ...prev, Status: !prev.Status }));
                                            }}
                                            className={`w-12 h-6 rounded-full p-1 transition-colors ${formData.Status !== false ? 'bg-green-500' : 'bg-gray-300'}`}
                                        >
                                            <div className={`w-4 h-4 bg-white rounded-full transition-transform ${formData.Status !== false ? 'translate-x-6' : 'translate-x-0'}`}></div>
                                        </button>
                                        <span className="text-sm text-gray-500">Available</span>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <span className="text-black font-semibold block text-sm">Track Stock</span>
                                    <div className="flex items-center gap-2">
                                        <button 
                                            onClick={(e) => {
                                                e.preventDefault();
                                                setFormData(prev => ({ ...prev, trackStock: !prev.trackStock }));
                                            }}
                                            className={`w-12 h-6 rounded-full p-1 transition-colors ${formData.trackStock ? 'bg-green-500' : 'bg-gray-300'}`}
                                        >
                                            <div className={`w-4 h-4 bg-white rounded-full transition-transform ${formData.trackStock ? 'translate-x-6' : 'translate-x-0'}`}></div>
                                        </button>
                                        <span className="text-sm text-gray-500">Yes</span>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <span className="text-black font-semibold block text-sm">Current Stock</span>
                                    <input 
                                        type="number"
                                        value={formData.currentStock || ''}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setFormData(prev => ({ ...prev, currentStock: val }));
                                        }}
                                        className="w-full bg-white rounded-md px-3 py-1.5 text-sm border-none shadow-sm focus:outline-none focus:ring-1 focus:ring-purple-200"
                                        placeholder="48"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <span className="text-black font-semibold block text-sm">{t('menuItems.form.lowStockThreshold', 'Low stock threshold')}</span>
                                    <input 
                                        type="number"
                                        value={formData.lowStockAlert || ''}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setFormData(prev => ({ ...prev, lowStockAlert: val }));
                                        }}
                                        className="w-full bg-white rounded-md px-3 py-1.5 text-sm border-none shadow-sm focus:outline-none focus:ring-1 focus:ring-purple-200"
                                        placeholder="10"
                                    />
                                </div>

                            </div>
                        </div>
                    </div>
                </div>


                {/* Upload Image */}
                <div className="space-y-2">
                    <label className="text-gray-500 font-medium text-lg">Upload Image (Max 10MB)</label>
                    <div className="relative p-[1.5px] rounded-xl overflow-hidden">
                        <div className="absolute inset-0 bg-gradient-to-b from-[#6A1B9A] to-[#D32F2F] opacity-70"></div>
                        <div className="relative bg-gradient-to-br from-[#fcf6fc] to-[#fdf2f2] rounded-[10.5px] py-8 flex flex-col sm:flex-row items-center justify-center gap-6">
                            
                            {formData.image ? (
                                <img
                                    src={getImageUrl(formData.image)}
                                    alt="Menu item"
                                    className="w-[88px] h-[88px] rounded-lg object-cover bg-[#E5E7EB] shadow-sm"
                                    onError={(e) => {
                                        e.target.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="88" height="88"%3E%3Crect width="88" height="88" fill="%23E2E6EC"/%3E%3C/svg%3E';
                                    }}
                                />
                            ) : (
                                <div className="w-[88px] h-[88px] bg-[#E5E7EB] rounded-lg flex items-center justify-center shadow-sm">
                                    <svg className="w-8 h-8 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                                        <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
                                    </svg>
                                </div>
                            )}

                            <div className="flex gap-3">
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*"
                                    onChange={handleFileSelect}
                                    className="hidden"
                                    disabled={isUploading || isLoading}
                                />
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    disabled={isUploading || isLoading}
                                    className="px-6 py-2.5 rounded-lg bg-gradient-to-b from-[#6A1B9A] to-[#D32F2F] text-white font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
                                >
                                    {isUploading ? 'Uploading...' : 'Choose File'}
                                </button>
                                <button
                                    type="button"
                                    className="px-6 py-2.5 rounded-lg bg-gradient-to-b from-[#6A1B9A] to-[#D32F2F] text-white font-medium hover:opacity-90 transition-opacity"
                                >
                                    Take Photo
                                </button>
                            </div>

                        </div>
                    </div>
                </div>

                {/* Net Price & Price */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                        <label className="text-gray-500 font-medium text-lg">Net Price</label>
                        <div className="relative p-[1.5px] rounded-xl overflow-hidden group">
                            <div className="absolute inset-0 bg-gradient-to-b from-[#6A1B9A] to-[#D32F2F] opacity-70 group-hover:opacity-100 transition-opacity"></div>
                            <div className="relative bg-gradient-to-br from-[#fcf6fc] to-[#fdf2f2] rounded-[10.5px] px-5 py-3">
                                <input
                                    type="number"
                                    step="0.01"
                                    value={formData.itemPrice ?? ''}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        setFormData(prev => ({
                                            ...prev,
                                            itemPrice: val,
                                            price: prev.isPriceCustom ? prev.price : val
                                        }));
                                    }}
                                    className="w-full bg-transparent text-black font-medium focus:outline-none"
                                    placeholder={`1000 ${currencySymbol}`}
                                />
                            </div>
                        </div>
                    </div>
                    
                    <div className="space-y-2">
                        <label className="text-gray-500 font-medium text-lg">Price</label>
                        <div className="relative p-[1.5px] rounded-xl overflow-hidden group">
                            <div className="absolute inset-0 bg-gradient-to-b from-[#6A1B9A] to-[#D32F2F] opacity-70 group-hover:opacity-100 transition-opacity"></div>
                            <div className="relative bg-gradient-to-br from-[#fcf6fc] to-[#fdf2f2] rounded-[10.5px] px-5 py-3">
                                <input
                                    type="number"
                                    step="0.01"
                                    value={formData.price ?? ''}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        setFormData(prev => ({
                                            ...prev,
                                            price: val,
                                            isPriceCustom: true
                                        }));
                                    }}
                                    className="w-full bg-transparent text-black font-medium focus:outline-none"
                                    placeholder={`800 ${currencySymbol}`}
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Category & Tax */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                        <label htmlFor="menu-item-category" className="text-gray-500 font-medium text-lg">
                            {t('menuItems.form.category', 'Category')} *
                        </label>
                        <div className="relative p-[1.5px] rounded-xl overflow-hidden group">
                            <div className="absolute inset-0 bg-gradient-to-b from-[#6A1B9A] to-[#D32F2F] opacity-70 group-hover:opacity-100 transition-opacity"></div>
                            <div className="relative bg-gradient-to-br from-[#fcf6fc] to-[#fdf2f2] rounded-[10.5px] px-5 py-3 pr-10">
                                <select
                                    id="menu-item-category"
                                    required
                                    value={formData.itemsTypesId}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        setFormData(prev => ({ ...prev, itemsTypesId: val }));
                                    }}
                                    disabled={isLoadingCategories || activeCategories.length === 0}
                                    className="w-full bg-transparent text-black font-medium focus:outline-none appearance-none disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    <option value="">
                                        {isLoadingCategories
                                            ? t('menuItems.categoriesLoading', 'Loading categories...')
                                            : t('menuItems.selectCategory', 'Select Category')}
                                    </option>
                                    {activeCategories.map((category) => {
                                        const categoryId = category.Items_types_id ?? category.id;
                                        if (categoryId === undefined || categoryId === null || categoryId === '') return null;
                                        return (
                                            <option key={String(categoryId)} value={String(categoryId)}>
                                                {category.Name || category.name || t('menuItems.unnamedCategory', 'Category')}
                                            </option>
                                        );
                                    })}
                                </select>
                                <MdKeyboardArrowDown className="absolute right-4 top-1/2 -translate-y-1/2 text-black text-2xl pointer-events-none" />
                            </div>
                        </div>
                        {isCategoriesError && (
                            <p role="alert" className="text-sm text-red-600">
                                {t('menuItems.categoriesLoadError', 'Could not load categories. Try again.')}
                            </p>
                        )}
                        {activeCategories.length === 0 && !isLoadingCategories && !isCategoriesError && (
                            <p className="text-sm text-amber-800" role="status">
                                {t('menuItems.noActiveCategories', 'No active categories found. Create a category before saving this menu item.')}
                            </p>
                        )}
                        {activeCategories.length === 0 && isCategoriesError && onRetryCategories && (
                            <button
                                type="button"
                                onClick={onRetryCategories}
                                className="text-sm font-semibold text-purple-800 underline underline-offset-2"
                            >
                                {t('menuItems.retryCategories', 'Retry loading categories')}
                            </button>
                        )}
                        {activeCategories.length === 0 && !isLoadingCategories && onManageCategories && (
                            <button
                                type="button"
                                onClick={onManageCategories}
                                className="text-sm font-semibold text-purple-800 underline underline-offset-2"
                            >
                                {t('menuItems.createCategory', 'Create a category')}
                            </button>
                        )}
                    </div>
                    
                    <div className="space-y-2">
                        <label className="text-gray-500 font-medium text-lg">Tax</label>
                        <div className="relative p-[1.5px] rounded-xl overflow-hidden group">
                            <div className="absolute inset-0 bg-gradient-to-b from-[#6A1B9A] to-[#D32F2F] opacity-70 group-hover:opacity-100 transition-opacity"></div>
                            <div className="relative bg-gradient-to-br from-[#fcf6fc] to-[#fdf2f2] rounded-[10.5px] px-5 py-3 pr-10">
                                <select
                                    value={formData.taxId !== undefined && formData.taxId !== null ? String(formData.taxId) : 'none'}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        setFormData(prev => ({ ...prev, taxId: val }));
                                    }}
                                    className="w-full bg-transparent text-black font-medium focus:outline-none appearance-none cursor-pointer"
                                >
                                    <option value="none">none</option>
                                    {Array.isArray(taxData) && taxData.filter(isTaxSetupActive).map((tax) => {
                                        const rawId = tax.Tax_setup_id ?? tax.Tax_id ?? tax.tax_id ?? tax.id;
                                        if (rawId === undefined || rawId === null) return null;
                                        const taxId = String(rawId);
                                        const taxName = tax.title || tax.Tax_name || tax.tax_name || tax.name || 'Tax';
                                        const taxRate = tax.rate ?? tax.Rate ?? tax.percentage ?? 0;
                                        return (
                                            <option key={taxId} value={taxId}>
                                                {taxName} ({taxRate}%)
                                            </option>
                                        );
                                    })}
                                </select>
                                <MdKeyboardArrowDown className="absolute right-4 top-1/2 -translate-y-1/2 text-black text-2xl pointer-events-none" />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Show Variants */}
                <div className="space-y-2 mt-4">
                    <div className="relative p-[1.5px] rounded-xl overflow-hidden">
                        <div className="absolute inset-0 bg-gradient-to-b from-[#6A1B9A] to-[#D32F2F] opacity-70"></div>
                        <button
                            type="button"
                            onClick={() => setShowVariants(!showVariants)}
                            className="relative w-full bg-gradient-to-br from-[#fcf6fc] to-[#fdf2f2] rounded-[10.5px] px-5 py-4 flex items-center justify-between transition-colors"
                        >
                            <span className="text-black font-medium">{t('menuItems.showVariants')}</span>
                            {showVariants ? (
                                <MdKeyboardArrowUp className="text-black text-2xl" />
                            ) : (
                                <MdKeyboardArrowDown className="text-black text-2xl" />
                            )}
                        </button>
                    </div>

                    {showVariants && (
                        <div className="relative p-[1.5px] rounded-xl overflow-hidden mt-2">
                            <div className="absolute inset-0 bg-gradient-to-b from-[#6A1B9A] to-[#D32F2F] opacity-30"></div>
                            <div className="relative bg-[#fcf6fc]/50 rounded-[10.5px] p-5 space-y-3">
                                <div className="max-h-60 overflow-y-auto space-y-2">
                                    {availableVariants.length === 0 ? (
                                        <p className="text-sm text-gray-500">{t('menuItems.noVariants')}</p>
                                    ) : availableVariants.map((variant) => {
                                        const variantId = variant.item_Variants_id;
                                        return (
                                            <div key={variantId} className="flex items-center gap-3 bg-white p-3 rounded-lg hover:bg-gray-50 shadow-sm border border-gray-100">
                                                <label className="flex flex-1 items-center gap-3 min-w-0 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedVariants.some(id => String(id) === String(variantId))}
                                                        onChange={() => handleToggleVariant(variantId)}
                                                        className="w-5 h-5 text-purple-600 rounded focus:ring-2 focus:ring-purple-500"
                                                    />
                                                    <span className="flex-1 min-w-0">
                                                        <span className="block font-medium text-black">{variant.Variants}</span>
                                                        <span className="block text-sm text-gray-500">{variant.prices} {currencySymbol}</span>
                                                    </span>
                                                </label>
                                                <button
                                                    type="button"
                                                    onClick={() => handleEditVariant(variant)}
                                                    disabled={isLoadingVariantDetails}
                                                    title={t('menuItems.editVariant')}
                                                    aria-label={`${t('menuItems.editVariant')}: ${variant.Variants}`}
                                                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg disabled:opacity-50"
                                                >
                                                    <FaEdit />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleManageVariant(variant, 'disable')}
                                                    disabled={isLoadingVariantDetails}
                                                    title={t('menuItems.disableVariant')}
                                                    aria-label={`${t('menuItems.disableVariant')}: ${variant.Variants}`}
                                                    className="p-2 text-amber-600 hover:bg-amber-50 rounded-lg disabled:opacity-50"
                                                >
                                                    <FiSlash />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleManageVariant(variant, 'delete')}
                                                    disabled={isLoadingVariantDetails}
                                                    title={t('menuItems.deleteVariant')}
                                                    aria-label={`${t('menuItems.deleteVariant')}: ${variant.Variants}`}
                                                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg disabled:opacity-50"
                                                >
                                                    <FaTrash />
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowVariantModal(true)}
                                    className="w-full py-3 rounded-lg bg-gradient-to-b from-[#6A1B9A] to-[#D32F2F] text-white font-medium hover:opacity-90 transition-opacity cursor-pointer"
                                >
                                    + {t('menuItems.addVariant')}
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Show Addons */}
                <div className="space-y-2 mt-4">
                    <div className="relative p-[1.5px] rounded-xl overflow-hidden">
                        <div className="absolute inset-0 bg-gradient-to-b from-[#6A1B9A] to-[#D32F2F] opacity-70"></div>
                        <button
                            onClick={() => setShowAddons(!showAddons)}
                            className="relative w-full bg-gradient-to-br from-[#fcf6fc] to-[#fdf2f2] rounded-[10.5px] px-5 py-4 flex items-center justify-between transition-colors cursor-pointer"
                        >
                            <span className="text-black font-medium">{t('menuItems.showAddons')}</span>
                            {showAddons ? (
                                <MdKeyboardArrowUp className="text-black text-2xl" />
                            ) : (
                                <MdKeyboardArrowDown className="text-black text-2xl" />
                            )}
                        </button>
                    </div>

                    {showAddons && (
                        <div className="relative p-[1.5px] rounded-xl overflow-hidden mt-2">
                            <div className="absolute inset-0 bg-gradient-to-b from-[#6A1B9A] to-[#D32F2F] opacity-30"></div>
                            <div className="relative bg-[#fcf6fc]/50 rounded-[10.5px] p-5 space-y-3">
                                {isLoadingAddonDetails && (
                                    <p role="status" className="text-sm text-gray-600">{t('menuItems.loading')}</p>
                                )}
                                <div className="max-h-60 overflow-y-auto space-y-2">
                                    {availableAddons.map((addon) => (
                                        <div key={addon.item_Addons_id} className="flex flex-wrap items-center gap-3 bg-white p-3 rounded-lg hover:bg-gray-50 shadow-sm border border-gray-100">
                                            <label className="flex basis-full flex-1 items-center gap-3 min-w-0 cursor-pointer sm:basis-0">
                                                <input
                                                    type="checkbox"
                                                    checked={selectedAddons.includes(addon.item_Addons_id)}
                                                    onChange={() => handleToggleAddon(addon.item_Addons_id)}
                                                    className="w-5 h-5 text-purple-600 rounded focus:ring-2 focus:ring-purple-500"
                                                />
                                                <div className="flex-1 min-w-0">
                                                    <p className="font-medium text-black truncate">{addon.Addons}</p>
                                                    <p className="text-sm text-gray-500">{addon.prices} {currencySymbol}</p>
                                                </div>
                                            </label>
                                            <div className="flex w-full shrink-0 items-center justify-end gap-2 sm:w-auto">
                                                <button
                                                    type="button"
                                                    onClick={() => handleEditAddon(addon)}
                                                    aria-label={`${t('menuItems.editAddon')}: ${addon.Addons}`}
                                                    title={t('menuItems.editAddon')}
                                                    disabled={isLoadingAddonDetails}
                                                    className="inline-flex items-center gap-1 rounded-md border border-purple-200 bg-white px-2 py-1.5 text-sm font-medium text-purple-700 hover:bg-purple-50 disabled:opacity-50"
                                                >
                                                    <FaEdit />
                                                    <span>{t('menuItems.editAddon')}</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteAddon(addon)}
                                                    aria-label={`${t('menuItems.deleteAddon')}: ${addon.Addons}`}
                                                    title={t('menuItems.deleteAddon')}
                                                    disabled={isLoadingAddonDetails}
                                                    className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                                                >
                                                    <FaTrash />
                                                    <span>{t('menuItems.deleteAddon')}</span>
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowAddonModal(true)}
                                    className="w-full py-3 rounded-lg bg-gradient-to-b from-[#6A1B9A] to-[#D32F2F] text-white font-medium hover:opacity-90 transition-opacity cursor-pointer"
                                >
                                    + {t('menuItems.addAddon')}
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Save Button */}
                <div className="pt-6">
                    <button
                        type="button"
                        onClick={handleSave}
                        disabled={isLoading || isLoadingCategories || activeCategories.length === 0}
                        className="w-full py-4 rounded-xl bg-gradient-to-b from-[#6A1B9A] to-[#D32F2F] text-white text-xl font-medium hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                    >
                        {isLoading && (
                            <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                        )}
                        <span>{isLoading ? t('menuItems.saving', 'Saving...') : t('menuItems.save', 'Save')}</span>
                    </button>
                </div>
            </div>
        </div>
    );
};

export default MenuItemForm;
