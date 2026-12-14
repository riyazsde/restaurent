import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { toast } from 'react-toastify';
import {
    useCreateEmployeeCategory,
    useDeactivateEmployeeCategory,
    useEmployeeCategories,
    useUpdateEmployeeCategory
} from '../../hooks/queries/useEmployee';

const getEmployeeCategoryId = (category) => [
    category?._id,
    category?.id,
    category?.category_id,
    category?.categoryId,
    category?.employee_category_id,
    category?.employeeCategoryId,
    category?.Category_id
].find((id) => id !== null && id !== undefined && String(id).trim() !== '');

const EmployeeCategoryManager = ({ onClose }) => {
    const { t } = useTranslation('employee');
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [editingCategory, setEditingCategory] = useState(null);
    const { data: categories = [], isLoading, isError, error, refetch } = useEmployeeCategories(true);
    const createMutation = useCreateEmployeeCategory();
    const updateMutation = useUpdateEmployeeCategory();
    const deactivateMutation = useDeactivateEmployeeCategory();
    const isSaving = createMutation.isPending || updateMutation.isPending;
    const sortedCategories = useMemo(
        () => [...categories].sort((first, second) => Number(second.active !== false) - Number(first.active !== false)),
        [categories]
    );

    const resetForm = () => {
        setEditingCategory(null);
        setName('');
        setDescription('');
    };

    const handleEdit = (category) => {
        if (!getEmployeeCategoryId(category)) {
            toast.error(t('categories.invalidId', 'This category cannot be edited because it has no category ID.'));
            return;
        }
        setEditingCategory(category);
        setName(category.name || '');
        setDescription(category.description || '');
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        const payload = { name: name.trim(), description: description.trim() };
        if (!payload.name) return;

        try {
            if (editingCategory) {
                const id = getEmployeeCategoryId(editingCategory);
                if (!id) {
                    toast.error(t('categories.invalidId', 'This category cannot be edited because it has no category ID.'));
                    return;
                }
                await updateMutation.mutateAsync({
                    id,
                    data: payload
                });
                toast.success(t('categories.updated', 'Category updated.'));
            } else {
                await createMutation.mutateAsync(payload);
                toast.success(t('categories.created', 'Category created.'));
            }
            resetForm();
        } catch (mutationError) {
            toast.error(mutationError.message || t('categories.saveError', 'Unable to save the category.'));
        }
    };

    const handleToggleActive = async (category) => {
        const id = getEmployeeCategoryId(category);
        if (!id) {
            toast.error(t('categories.invalidId', 'This category cannot be changed because it has no category ID.'));
            return;
        }

        try {
            if (category.active === false) {
                await updateMutation.mutateAsync({ id, data: { active: true } });
                toast.success(t('categories.reactivated', 'Category reactivated.'));
            } else {
                await deactivateMutation.mutateAsync(id);
                toast.success(t('categories.deactivated', 'Category deactivated.'));
            }
        } catch (mutationError) {
            toast.error(mutationError.message || t('categories.statusError', 'Unable to update category status.'));
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" role="presentation">
            <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="employee-categories-title"
                className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-7"
            >
                <header className="mb-6 flex items-start justify-between gap-4">
                    <div>
                        <h2 id="employee-categories-title" className="text-xl font-bold text-gray-900">
                            {t('categories.title', 'Manage employee categories')}
                        </h2>
                        <p className="mt-1 text-sm text-gray-600">
                            {t('categories.subtitle', 'Create categories for your team. Active categories appear in the employee form.')}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={t('categories.close', 'Close')}
                        className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-800"
                    >
                        <X size={20} aria-hidden="true" />
                    </button>
                </header>

                <form onSubmit={handleSubmit} className="mb-6 space-y-4 rounded-xl border border-purple-100 bg-purple-50/50 p-4">
                    <div>
                        <label htmlFor="employee-category-name" className="mb-1 block text-sm font-medium text-gray-800">
                            {t('categories.name', 'Category name')}
                        </label>
                        <input
                            id="employee-category-name"
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            maxLength={60}
                            required
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-200"
                        />
                    </div>
                    <div>
                        <label htmlFor="employee-category-description" className="mb-1 block text-sm font-medium text-gray-800">
                            {t('categories.description', 'Description')}
                        </label>
                        <textarea
                            id="employee-category-description"
                            value={description}
                            onChange={(event) => setDescription(event.target.value)}
                            rows={2}
                            maxLength={240}
                            className="w-full resize-y rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-200"
                        />
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <button
                            type="submit"
                            disabled={isSaving || deactivateMutation.isPending || !name.trim()}
                            className="inline-flex items-center gap-2 rounded-lg bg-purple-700 px-4 py-2 text-sm font-semibold text-white hover:bg-purple-800 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {editingCategory ? <Pencil size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
                            {isSaving
                                ? t('categories.saving', 'Saving...')
                                : editingCategory
                                    ? t('categories.saveChanges', 'Save changes')
                                    : t('categories.add', 'Add category')}
                        </button>
                        {editingCategory && (
                            <button
                                type="button"
                                onClick={resetForm}
                                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
                            >
                                {t('categories.cancelEdit', 'Cancel edit')}
                            </button>
                        )}
                    </div>
                </form>

                <div>
                    <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">
                        {t('categories.existing', 'Existing categories')}
                    </h3>
                    {isLoading ? (
                        <p className="py-5 text-sm text-gray-600">{t('categories.loading', 'Loading categories...')}</p>
                    ) : isError ? (
                        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
                            <p>{error?.message || t('categories.loadError', 'Unable to load categories.')}</p>
                            <button type="button" onClick={() => refetch()} className="mt-2 font-semibold underline">
                                {t('categories.retry', 'Try again')}
                            </button>
                        </div>
                    ) : sortedCategories.length === 0 ? (
                        <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-600">
                            {t('categories.empty', 'No categories yet. Add one above.')}
                        </p>
                    ) : (
                        <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
                            {sortedCategories.map((category, index) => {
                                const categoryId = getEmployeeCategoryId(category);
                                const rowKey = categoryId || category.role || category.name || index;
                                const isActive = category.active !== false;
                                const isChangingStatus = deactivateMutation.isPending || updateMutation.isPending;
                                return (
                                    <li key={rowKey} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-semibold text-gray-900">{category.name || category.role}</span>
                                                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}`}>
                                                    {isActive ? t('categories.active', 'Active') : t('categories.inactive', 'Inactive')}
                                                </span>
                                            </div>
                                            {category.role && category.role !== category.name && (
                                                <p className="mt-1 text-xs text-gray-500">
                                                    {t('categories.roleValue', 'Employee role value')}: {category.role}
                                                </p>
                                            )}
                                            {category.description && <p className="mt-1 break-words text-sm text-gray-600">{category.description}</p>}
                                        </div>
                                        {categoryId ? (
                                            <div className="flex shrink-0 gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => handleEdit(category)}
                                                    className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                                                >
                                                    <Pencil size={14} aria-hidden="true" />
                                                    {t('categories.edit', 'Edit')}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleActive(category)}
                                                    disabled={isChangingStatus}
                                                    className={`inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-60 ${isActive ? 'border-red-200 text-red-700 hover:bg-red-50' : 'border-green-200 text-green-700 hover:bg-green-50'}`}
                                                >
                                                    {isActive ? <Trash2 size={14} aria-hidden="true" /> : <RotateCcw size={14} aria-hidden="true" />}
                                                    {isActive ? t('categories.deactivate', 'Deactivate') : t('categories.reactivate', 'Reactivate')}
                                                </button>
                                            </div>
                                        ) : (
                                            <span className="shrink-0 rounded-lg bg-gray-100 px-3 py-2 text-xs font-medium text-gray-600">
                                                {t('categories.systemManaged', 'System managed')}
                                            </span>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>
            </section>
        </div>
    );
};

export default EmployeeCategoryManager;
