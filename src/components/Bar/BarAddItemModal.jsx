import React, { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { FiPlus, FiX } from 'react-icons/fi';
import { toast } from 'react-toastify';
import itemsService from '../../services/itemsService';
import itemTypesService from '../../services/itemTypesService';
import { useTaxSetup } from '../../hooks/queries/useTaxSetup';
import { isTaxSetupActive } from '../POS/utils/posHelpers';
import { buildBarItemPayload, getDrinkCategories } from '../../utils/barItemPayload';

const getCategoryId = (category) => category?.Items_types_id ?? category?.id ?? category?._id;
const getTaxId = (tax) => tax?.Tax_setup_id ?? tax?.Tax_id ?? tax?.tax_id ?? tax?.id;

const BarAddItemModal = ({ isOpen, onClose, categories = [], currency = '' }) => {
    const { t } = useTranslation('common');
    const queryClient = useQueryClient();
    const { data: taxData = [] } = useTaxSetup();
    const drinkCategories = useMemo(() => getDrinkCategories(categories), [categories]);
    const activeTaxes = useMemo(
        () => (Array.isArray(taxData) ? taxData.filter(isTaxSetupActive) : []),
        [taxData]
    );
    const [itemName, setItemName] = useState('');
    const [description, setDescription] = useState('');
    const [price, setPrice] = useState('');
    const [size, setSize] = useState('');
    const [stockQuantity, setStockQuantity] = useState('0');
    const [categoryId, setCategoryId] = useState('');
    const [taxId, setTaxId] = useState('');
    const [newCategories, setNewCategories] = useState([]);
    const [showCategoryForm, setShowCategoryForm] = useState(false);
    const [categoryName, setCategoryName] = useState('');
    const [categoryDetails, setCategoryDetails] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [isCreatingCategory, setIsCreatingCategory] = useState(false);

    useEffect(() => {
        if (!isOpen) return;
        setItemName('');
        setDescription('');
        setPrice('');
        setSize('');
        setStockQuantity('0');
        setCategoryId('');
        setTaxId('');
        setNewCategories([]);
        setShowCategoryForm(false);
        setCategoryName('');
        setCategoryDetails('');
        setIsSaving(false);
        setIsCreatingCategory(false);
    }, [isOpen]);

    const availableDrinkCategories = useMemo(
        () => getDrinkCategories([...drinkCategories, ...newCategories]),
        [drinkCategories, newCategories]
    );

    useEffect(() => {
        if (!categoryId && availableDrinkCategories.length > 0) {
            const firstCategoryId = getCategoryId(availableDrinkCategories[0]);
            if (firstCategoryId != null) setCategoryId(String(firstCategoryId));
        }
    }, [availableDrinkCategories, categoryId]);

    if (!isOpen) return null;

    const createDrinkCategory = async (event) => {
        event.preventDefault();
        const name = categoryName.trim();
        if (!name) {
            toast.error(t('bar.addItemModal.categoryNameRequired', 'Enter a category name.'));
            return;
        }

        setIsCreatingCategory(true);
        try {
            const response = await itemTypesService.createItemType({
                emozi: '🍸',
                Name: name,
                details: categoryDetails.trim(),
                category_type: 'Drink',
                Status: true
            });
            if (response?.success === false) {
                throw new Error(response.message || t('bar.addItemModal.categoryError', 'Could not create drink category.'));
            }

            const createdCategoryResponse = response?.data?.Items_types_id
                ? response.data
                : response?.data?.data || response?.data || response;
            const createdCategory = {
                ...createdCategoryResponse,
                Name: createdCategoryResponse?.Name || createdCategoryResponse?.name || name,
                category_type: createdCategoryResponse?.category_type || 'Drink',
                Status: createdCategoryResponse?.Status ?? true
            };
            const createdId = getCategoryId(createdCategory);
            if (createdId == null) {
                throw new Error(t('bar.addItemModal.categoryIdMissing', 'The category was created but the API did not return its ID.'));
            }

            setCategoryId(String(createdId));
            setNewCategories((previous) => [...previous, createdCategory]);
            setShowCategoryForm(false);
            setCategoryName('');
            setCategoryDetails('');
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['drinkCategories'] }),
                queryClient.invalidateQueries({ queryKey: ['CATEGORIES'] })
            ]);
            toast.success(t('bar.addItemModal.categoryCreated', 'Drink category created.'));
        } catch (error) {
            toast.error(error.message || t('bar.addItemModal.categoryError', 'Could not create drink category.'));
        } finally {
            setIsCreatingCategory(false);
        }
    };

    const saveBarItem = async (event) => {
        event.preventDefault();
        if (!itemName.trim() || !categoryId || price === '' || !Number.isFinite(Number(price)) || Number(price) < 0) {
            toast.error(t('bar.addItemModal.requiredFields', 'Enter an item name, price, and Drink category.'));
            return;
        }

        const selectedCategory = availableDrinkCategories.find(
            (category) => String(getCategoryId(category)) === String(categoryId)
        );
        if (!selectedCategory) {
            toast.error(t('bar.addItemModal.invalidCategory', 'Choose an active Drink category.'));
            return;
        }

        setIsSaving(true);
        try {
            const payload = buildBarItemPayload({
                name: itemName,
                description,
                price,
                categoryId,
                size,
                stockQuantity,
                taxId,
                emoji: selectedCategory.Emozi || selectedCategory.emozi || selectedCategory.emoji
            });
            const response = await itemsService.createItem(payload);
            if (response?.success === false) {
                throw new Error(response.message || t('bar.addItemModal.saveError', 'Could not add bar item.'));
            }

            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['barItems'] }),
                queryClient.invalidateQueries({ queryKey: ['MENU_ITEMS'] }),
                queryClient.invalidateQueries({ queryKey: ['POS_ITEMS'] }),
                queryClient.invalidateQueries({ queryKey: ['pos-items'] })
            ]);
            toast.success(t('bar.addItemModal.saveSuccess', 'Bar item added.'));
            onClose();
        } catch (error) {
            toast.error(error.message || t('bar.addItemModal.saveError', 'Could not add bar item.'));
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4" role="presentation">
            <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="bar-add-item-title"
                className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
            >
                <div className="mb-5 flex items-center justify-between">
                    <div>
                        <h2 id="bar-add-item-title" className="text-xl font-bold text-gray-900">
                            {t('bar.addItemModal.title', 'Add bar item')}
                        </h2>
                        <p className="mt-1 text-sm text-gray-500">
                            {t('bar.addItemModal.subtitle', 'Bar items use the shared item catalog and a Drink category.')}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isSaving || isCreatingCategory}
                        aria-label={t('buttons.close', 'Close')}
                        className="rounded-full p-2 text-gray-500 hover:bg-gray-100"
                    >
                        <FiX size={20} />
                    </button>
                </div>

                <form onSubmit={saveBarItem} className="space-y-4">
                    <label className="block text-sm font-medium text-gray-700">
                        {t('bar.addItemModal.name', 'Item name')} *
                        <input
                            required
                            value={itemName}
                            onChange={(event) => setItemName(event.target.value)}
                            maxLength={120}
                            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-600"
                        />
                    </label>

                    <label className="block text-sm font-medium text-gray-700">
                        {t('bar.addItemModal.description', 'Description')}
                        <textarea
                            value={description}
                            onChange={(event) => setDescription(event.target.value)}
                            rows={2}
                            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-600"
                        />
                    </label>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <label className="block text-sm font-medium text-gray-700">
                            {t('bar.addItemModal.price', 'Sale price')} ({currency || t('bar.addItemModal.currency', 'store currency')}) *
                            <input
                                type="number"
                                required
                                min="0"
                                step="any"
                                value={price}
                                onChange={(event) => setPrice(event.target.value)}
                                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-600"
                            />
                        </label>
                        <label className="block text-sm font-medium text-gray-700">
                            {t('bar.addItemModal.size', 'Size')}
                            <input
                                value={size}
                                onChange={(event) => setSize(event.target.value)}
                                placeholder={t('bar.addItemModal.sizePlaceholder', 'e.g. 330 ml')}
                                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-600"
                            />
                        </label>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <label className="block text-sm font-medium text-gray-700">
                            {t('bar.addItemModal.category', 'Drink category')} *
                            <select
                                required
                                value={categoryId}
                                onChange={(event) => setCategoryId(event.target.value)}
                                className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-600"
                            >
                                <option value="">{t('bar.addItemModal.chooseCategory', 'Choose a category')}</option>
                                {availableDrinkCategories.map((category) => (
                                    <option key={getCategoryId(category)} value={getCategoryId(category)}>
                                        {category.Name || category.name}
                                    </option>
                                ))}
                            </select>
                            <button
                                type="button"
                                onClick={() => setShowCategoryForm((value) => !value)}
                                className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-purple-700 hover:text-purple-900"
                            >
                                <FiPlus size={14} />
                                {t('bar.addItemModal.createCategory', 'Create Drink category')}
                            </button>
                        </label>
                        <label className="block text-sm font-medium text-gray-700">
                            {t('bar.addItemModal.stock', 'Stock quantity')}
                            <input
                                type="number"
                                min="0"
                                step="1"
                                value={stockQuantity}
                                onChange={(event) => setStockQuantity(event.target.value)}
                                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-600"
                            />
                        </label>
                    </div>

                    {activeTaxes.length > 0 && (
                        <label className="block text-sm font-medium text-gray-700">
                            {t('bar.addItemModal.tax', 'Tax (optional)')}
                            <select
                                value={taxId}
                                onChange={(event) => setTaxId(event.target.value)}
                                className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-600"
                            >
                                <option value="">{t('bar.addItemModal.noTax', 'No tax')}</option>
                                {activeTaxes.map((tax) => {
                                    const id = getTaxId(tax);
                                    const name = tax.title || tax.Tax_name || tax.tax_name || tax.name || t('bar.addItemModal.tax', 'Tax');
                                    const rate = tax.rate ?? tax.Rate ?? tax.percentage;
                                    return (
                                        <option key={id} value={id}>
                                            {rate == null ? name : `${name} (${rate}%)`}
                                        </option>
                                    );
                                })}
                            </select>
                        </label>
                    )}

                    {showCategoryForm && (
                        <div className="rounded-xl border border-purple-100 bg-purple-50 p-4">
                            <p className="mb-3 text-sm font-semibold text-gray-800">
                                {t('bar.addItemModal.newCategoryTitle', 'New Drink category')}
                            </p>
                            <div className="space-y-3">
                                <input
                                    value={categoryName}
                                    onChange={(event) => setCategoryName(event.target.value)}
                                    placeholder={t('bar.addItemModal.categoryNamePlaceholder', 'e.g. Bar Drinks')}
                                    aria-label={t('bar.addItemModal.categoryName', 'Category name')}
                                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2"
                                />
                                <textarea
                                    value={categoryDetails}
                                    onChange={(event) => setCategoryDetails(event.target.value)}
                                    placeholder={t('bar.addItemModal.categoryDetailsPlaceholder', 'Beer, wine and cocktails')}
                                    aria-label={t('bar.addItemModal.categoryDetails', 'Category details')}
                                    rows={2}
                                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2"
                                />
                                <button
                                    type="button"
                                    onClick={createDrinkCategory}
                                    disabled={isCreatingCategory}
                                    className="rounded-lg bg-purple-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                                >
                                    {isCreatingCategory
                                        ? t('bar.addItemModal.creatingCategory', 'Creating...')
                                        : t('bar.addItemModal.saveCategory', 'Create category')}
                                </button>
                            </div>
                        </div>
                    )}

                    <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={isSaving || isCreatingCategory}
                            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                        >
                            {t('buttons.cancel', 'Cancel')}
                        </button>
                        <button
                            type="submit"
                            disabled={isSaving || isCreatingCategory}
                            className="rounded-lg bg-gradient-to-b from-[#6A1B9A] to-[#D32F2F] px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                        >
                            {isSaving
                                ? t('bar.addItemModal.saving', 'Adding...')
                                : t('bar.addItemModal.save', 'Add item')}
                        </button>
                    </div>
                </form>
            </section>
        </div>
    );
};

export default BarAddItemModal;
