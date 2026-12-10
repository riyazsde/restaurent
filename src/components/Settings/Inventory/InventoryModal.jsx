import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { FiX } from 'react-icons/fi';
import { useRestaurant } from '../../../hooks/queries/usePos';
import { resolveCurrencySymbol } from '../../../utils/currencyUtils';
import { getInventoryCategoryId, getInventoryCategoryName } from '../../../utils/inventoryUtils';

const defaultForm = {
    ingredient_name: '',
    ingredient_code: '',
    category: '',
    category_id: '',
    supplier: '',
    expiry_date: '',
    on_hand_quantity: '',
    unit: 'g',
    minimum_stock: '',
    maximum_stock: '',
    cost_per_unit: '',
    status: true
};

const InventoryModal = ({ 
    isOpen, 
    onClose, 
    onSubmit, 
    initialData, 
    isLoading, 
    activeTab = 'Restaurant',
    categories = [],
    nextItemCode = 'ING-001',
    isCategoriesLoading = false,
    isCategoriesError = false
}) => {
    const { t } = useTranslation('settings');
    const { data: restaurantData } = useRestaurant();
    const currency = resolveCurrencySymbol(restaurantData?.currency);
    const [formData, setFormData] = useState(defaultForm);
    const [categoryError, setCategoryError] = useState('');

    useEffect(() => {
        if (isOpen) {
            setCategoryError('');
            if (initialData) {
                const code = initialData.ingredient_code || initialData.code || initialData.ingredient_id || (initialData.id ? `ING-00${initialData.id}` : 'ING-001');
                const categoryReference = initialData.category_id ?? initialData.category;
                const initialCategoryId = categoryReference && typeof categoryReference === 'object'
                    ? getInventoryCategoryId(categoryReference)
                    : categoryReference;
                setFormData({
                    id: initialData.id || initialData._id,
                    ingredient_name: initialData.ingredient_name || initialData.name || '',
                    ingredient_code: code,
                    category: initialData.category_name || (typeof initialData.category === 'string' ? initialData.category : '') || '',
                    category_id: initialCategoryId !== undefined && initialCategoryId !== null && initialCategoryId !== ''
                        ? String(initialCategoryId)
                        : '',
                    supplier: initialData.supplier || '',
                    expiry_date: initialData.expiry_date ? String(initialData.expiry_date).split('T')[0] : '',
                    on_hand_quantity: initialData.on_hand_quantity !== undefined ? initialData.on_hand_quantity : (initialData.on_hand !== undefined ? initialData.on_hand : (initialData.stock || '')),
                    unit: initialData.unit || (activeTab === 'Restaurant' ? 'g' : 'bottle'),
                    minimum_stock: initialData.minimum_stock !== undefined ? initialData.minimum_stock : (initialData.min_stock || ''),
                    maximum_stock: initialData.maximum_stock !== undefined ? initialData.maximum_stock : (initialData.max_stock || ''),
                    cost_per_unit: initialData.cost_per_unit !== undefined ? initialData.cost_per_unit : (initialData.costPerUnit || ''),
                    status: initialData.status !== undefined ? initialData.status : true
                });
            } else {
                setFormData({
                    ...defaultForm,
                    ingredient_code: nextItemCode || `ING-${Math.floor(100 + Math.random() * 900)}`,
                    unit: activeTab === 'Restaurant' ? 'g' : 'bottle'
                });
            }
        }
    }, [isOpen, initialData, activeTab, nextItemCode]);

    if (!isOpen) return null;

    const isEditMode = !!initialData;

    const handleChange = (field, value) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();

        const selectedCategory = categories.find(category =>
            String(getInventoryCategoryId(category)) === String(formData.category_id)
        );
        const resolvedCategoryId = getInventoryCategoryId(selectedCategory);
        const categoryText = getInventoryCategoryName(selectedCategory);

        if (resolvedCategoryId === undefined || resolvedCategoryId === null || resolvedCategoryId === '') {
            setCategoryError(
                isCategoriesLoading
                    ? t('inventory.loadingCategories', 'Loading categories...')
                    : isCategoriesError
                    ? t('inventory.categoryLoadError', 'Could not load categories. Refresh the page and try again.')
                    : categories.length === 0
                        ? t('inventory.noCategoriesAvailable', 'No inventory categories are available. Create a category before adding this item.')
                        : t('inventory.invalidCategory', 'Choose a category from the available list.')
            );
            return;
        }

        const finalCode = formData.ingredient_code?.trim() || nextItemCode || `ING-${Math.floor(100 + Math.random() * 900)}`;

        const payload = {
            ...formData,
            ingredient_name: formData.ingredient_name.trim(),
            ingredient_code: finalCode,
            category: resolvedCategoryId,
            category_id: resolvedCategoryId,
            category_name: categoryText,
            unit: (formData.unit || (activeTab === 'Restaurant' ? 'g' : 'bottle')).trim(),
            on_hand_quantity: parseFloat(formData.on_hand_quantity) || 0,
            minimum_stock: parseFloat(formData.minimum_stock) || 0,
            maximum_stock: parseFloat(formData.maximum_stock) || 0,
            cost_per_unit: parseFloat(formData.cost_per_unit) || 0,
            // Also normalize properties for API compatibility
            on_hand: parseFloat(formData.on_hand_quantity) || 0,
            min_stock: parseFloat(formData.minimum_stock) || 0,
            max_stock: parseFloat(formData.maximum_stock) || 0,
            supplier: formData.supplier?.trim() || '',
            expiry_date: formData.expiry_date || '',
            status: Boolean(formData.status),
            Status: Boolean(formData.status)
        };
        onSubmit(payload);
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 font-poppins">
            <div className="bg-white rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
                
                {/* Header Section matching Figma */}
                <div className="bg-gradient-to-r from-[#701A75] via-[#8E1C58] to-[#BD1B2F] p-6 text-white relative">
                    <button 
                        type="button"
                        onClick={onClose}
                        className="absolute top-6 right-6 text-white/80 hover:text-white transition-colors"
                    >
                        <FiX className="w-5 h-5" />
                    </button>
                    <h2 className="text-2xl font-bold mb-1 text-white">
                        {isEditMode ? t('inventory.editIngredient', 'Edit Ingredient') : t('inventory.addIngredient', 'Add New Ingredient')}
                    </h2>
                    <p className="text-white/80 text-sm">
                        {isEditMode 
                            ? t('inventory.editIngredientSubtitle', 'Update ingredient details and stock information') 
                            : t('inventory.addIngredientSubtitle', 'Add a new ingredient to your inventory')}
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
                    {/* Basic Information */}
                    <div>
                        <h3 className="text-base font-bold text-gray-900 mb-4">
                            {t('inventory.basicInformation', 'Basic Information')}
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-gray-700">
                                    {t('inventory.ingredientName', 'Ingredient Name')} *
                                </label>
                                <input 
                                    type="text" 
                                    required
                                    value={formData.ingredient_name}
                                    onChange={(e) => handleChange('ingredient_name', e.target.value)}
                                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8200DB]/20 focus:border-[#8200DB] text-sm"
                                    placeholder={t('inventory.ingredientNamePlaceholder', 'e.g., Fresh Basil')}
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-gray-700">
                                    {t('inventory.ingredientCode', 'Ingredient Code')} *
                                </label>
                                <input 
                                    type="text" 
                                    required
                                    value={formData.ingredient_code}
                                    onChange={(e) => handleChange('ingredient_code', e.target.value)}
                                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8200DB]/20 focus:border-[#8200DB] text-sm font-mono"
                                    placeholder={t('inventory.ingredientCodePlaceholder', 'e.g., ING-001')}
                                />
                            </div>
                            <div className="space-y-1">
                                <label htmlFor="inventory-category-select" className="text-xs font-semibold text-gray-700">
                                    {t('inventory.category', 'Category')} *
                                </label>
                                <select
                                    id="inventory-category-select"
                                    required
                                    value={formData.category_id}
                                    disabled={isCategoriesLoading || isCategoriesError || categories.length === 0}
                                    aria-invalid={Boolean(categoryError)}
                                    aria-describedby="inventory-category-help"
                                    onChange={(e) => {
                                        const selectedCategory = categories.find(category =>
                                            String(getInventoryCategoryId(category)) === e.target.value
                                        );
                                        setFormData(prev => ({
                                            ...prev,
                                            category_id: e.target.value,
                                            category: getInventoryCategoryName(selectedCategory)
                                        }));
                                        setCategoryError('');
                                    }}
                                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8200DB]/20 focus:border-[#8200DB] text-sm disabled:bg-gray-100 disabled:text-gray-500"
                                >
                                    <option value="">
                                        {isCategoriesLoading
                                            ? t('inventory.loadingCategories', 'Loading categories...')
                                            : t('inventory.selectCategory', 'Select a category')}
                                    </option>
                                    {categories.map((category) => {
                                        const categoryId = getInventoryCategoryId(category);
                                        const categoryName = getInventoryCategoryName(category);
                                        if (categoryId === undefined || categoryId === null || !categoryName) return null;
                                        return (
                                            <option key={String(categoryId)} value={String(categoryId)}>
                                                {categoryName}
                                            </option>
                                        );
                                    })}
                                </select>
                                <p id="inventory-category-help" className={categoryError || isCategoriesError || categories.length === 0 ? 'text-xs text-red-600' : 'text-xs text-gray-500'} role={categoryError || isCategoriesError ? 'alert' : undefined}>
                                    {categoryError ||
                                        (isCategoriesError
                                            ? t('inventory.categoryLoadError', 'Could not load categories. Refresh the page and try again.')
                                            : categories.length === 0 && !isCategoriesLoading
                                                ? t('inventory.noCategoriesAvailable', 'No inventory categories are available. Create a category before adding this item.')
                                                : t('inventory.selectCategoryHelp', 'Choose an existing category. Category IDs cannot be entered manually.'))}
                                </p>
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-gray-700">
                                    {t('inventory.supplier', 'Supplier')} *
                                </label>
                                <input 
                                    type="text" 
                                    required
                                    value={formData.supplier}
                                    onChange={(e) => handleChange('supplier', e.target.value)}
                                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8200DB]/20 focus:border-[#8200DB] text-sm"
                                    placeholder={t('inventory.supplierPlaceholder', 'e.g., Fresh Farms Co.')}
                                />
                            </div>
                            <div className="space-y-1 sm:col-span-2">
                                <label className="text-xs font-semibold text-gray-700">
                                    {t('inventory.expiryDate', 'Expiry Date')} *
                                </label>
                                <input 
                                    type="date" 
                                    required
                                    value={formData.expiry_date}
                                    onChange={(e) => handleChange('expiry_date', e.target.value)}
                                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8200DB]/20 focus:border-[#8200DB] text-sm"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Stock Information */}
                    <div>
                        <h3 className="text-base font-bold text-gray-900 mb-4">
                            {t('inventory.stockInformation', 'Stock Information')}
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-gray-700">
                                    {t('inventory.onHandQuantity', 'On-Hand Quantity')} *
                                </label>
                                <input 
                                    type="number" 
                                    step="any"
                                    required
                                    value={formData.on_hand_quantity}
                                    onChange={(e) => handleChange('on_hand_quantity', e.target.value)}
                                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8200DB]/20 focus:border-[#8200DB] text-sm"
                                    placeholder="1000"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-gray-700">
                                    {t('inventory.unit', 'Unit')} *
                                </label>
                                <input 
                                    type="text" 
                                    required
                                    value={formData.unit}
                                    onChange={(e) => handleChange('unit', e.target.value)}
                                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8200DB]/20 focus:border-[#8200DB] text-sm"
                                    placeholder={t('inventory.unitPlaceholder', 'e.g., g,pc,ml')}
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-gray-700">
                                    {t('inventory.minStock', 'Minimum Stock')} *
                                </label>
                                <input 
                                    type="number" 
                                    step="any"
                                    required
                                    value={formData.minimum_stock}
                                    onChange={(e) => handleChange('minimum_stock', e.target.value)}
                                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8200DB]/20 focus:border-[#8200DB] text-sm"
                                    placeholder="500"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-gray-700">
                                    {t('inventory.maxStock', 'Maximum Stock')} *
                                </label>
                                <input 
                                    type="number" 
                                    step="any"
                                    required
                                    value={formData.maximum_stock}
                                    onChange={(e) => handleChange('maximum_stock', e.target.value)}
                                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8200DB]/20 focus:border-[#8200DB] text-sm"
                                    placeholder="3000"
                                />
                            </div>
                            <div className="space-y-1 sm:col-span-2">
                                <label className="text-xs font-semibold text-gray-700">
                                    {t('inventory.costPerUnit', 'Cost Per Unit')} ({currency}) *
                                </label>
                                <input 
                                    type="number" 
                                    step="any"
                                    required
                                    value={formData.cost_per_unit}
                                    onChange={(e) => handleChange('cost_per_unit', e.target.value)}
                                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8200DB]/20 focus:border-[#8200DB] text-sm"
                                    placeholder="0.015"
                                />
                            </div>
                        </div>
                    </div>
                </form>

                {/* Footer matching Figma */}
                <div className="p-6 bg-white border-t border-gray-100 flex gap-4">
                    <button 
                        type="button"
                        onClick={onClose}
                        className="flex-1 py-3 border border-gray-200 rounded-xl font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                        {t('inventory.cancel', 'Cancel')}
                    </button>
                    <button 
                        type="button"
                        onClick={handleSubmit}
                        disabled={isLoading}
                        className="flex-1 py-3 bg-[#8200DB] hover:bg-[#7200c4] text-white rounded-xl font-medium transition-colors disabled:opacity-70 flex justify-center items-center shadow-sm"
                    >
                        {isLoading ? (
                            <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                        ) : (
                            isEditMode ? t('inventory.update', 'Save Changes') : t('inventory.save', 'Add Ingredient')
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default InventoryModal;
