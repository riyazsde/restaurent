import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { toast } from 'react-toastify';
import { useCountries, useCreateCountry, useDeleteCountry, useUpdateCountry } from '../../hooks/queries/useAuth';
import { isCountryActive } from '../../utils/countryUtils';

const getCountryId = (country) => country.Country_id ?? country.id ?? country._id;

const CountryManagementTab = () => {
    const { t } = useTranslation('settings');
    const [countryName, setCountryName] = useState('');
    const [countryCode, setCountryCode] = useState('');
    const [editingId, setEditingId] = useState(null);
    const [editingName, setEditingName] = useState('');
    const [editingCode, setEditingCode] = useState('');
    const { data: countries = [], isLoading, isError, error, refetch } = useCountries();
    const createMutation = useCreateCountry();
    const updateMutation = useUpdateCountry();
    const deleteMutation = useDeleteCountry();
    const isBusy = createMutation.isPending || updateMutation.isPending || deleteMutation.isPending;
    const sortedCountries = useMemo(
        () => [...countries].sort((first, second) => (
            Number(isCountryActive(second)) - Number(isCountryActive(first))
            || String(first.Country_name || first.name || '').localeCompare(String(second.Country_name || second.name || ''))
        )),
        [countries]
    );

    const resetEdit = () => {
        setEditingId(null);
        setEditingName('');
        setEditingCode('');
    };

    const reportMutationResult = (response) => {
        if (response?.success === false) {
            throw new Error(response.message || t('countryManagement.actionError', 'Unable to save country changes.'));
        }
    };

    const handleCreate = async (event) => {
        event.preventDefault();
        const payload = {
            Country_name: countryName.trim(),
            code: countryCode.trim().toUpperCase(),
            Status: true
        };
        if (!payload.Country_name || !payload.code) return;

        try {
            const response = await createMutation.mutateAsync(payload);
            reportMutationResult(response);
            toast.success(t('countryManagement.created', 'Country created.'));
            setCountryName('');
            setCountryCode('');
        } catch (mutationError) {
            toast.error(mutationError.message || t('countryManagement.actionError', 'Unable to save country changes.'));
        }
    };

    const handleSaveEdit = async (country) => {
        const id = getCountryId(country);
        if (id === undefined || id === null) return;

        try {
            const response = await updateMutation.mutateAsync({
                id,
                Country_name: editingName.trim(),
                code: editingCode.trim().toUpperCase(),
                Status: isCountryActive(country)
            });
            reportMutationResult(response);
            toast.success(t('countryManagement.updated', 'Country updated.'));
            resetEdit();
        } catch (mutationError) {
            toast.error(mutationError.message || t('countryManagement.actionError', 'Unable to save country changes.'));
        }
    };

    const handleToggleActive = async (country) => {
        const id = getCountryId(country);
        if (id === undefined || id === null) return;
        const active = !isCountryActive(country);

        try {
            const response = await updateMutation.mutateAsync({
                id,
                Country_name: country.Country_name || country.name,
                code: country.code,
                Status: active
            });
            reportMutationResult(response);
            toast.success(active
                ? t('countryManagement.reactivated', 'Country reactivated.')
                : t('countryManagement.deactivated', 'Country deactivated.'));
        } catch (mutationError) {
            toast.error(mutationError.message || t('countryManagement.actionError', 'Unable to save country changes.'));
        }
    };

    const handleDelete = async (country) => {
        const id = getCountryId(country);
        if (id === undefined || id === null) return;
        const name = country.Country_name || country.name || '';
        if (!window.confirm(t('countryManagement.confirmDelete', 'Permanently delete {{country}}?', { country: name }))) return;

        try {
            const response = await deleteMutation.mutateAsync(id);
            reportMutationResult(response);
            toast.success(t('countryManagement.deleted', 'Country permanently deleted.'));
        } catch (mutationError) {
            toast.error(mutationError.message || t('countryManagement.actionError', 'Unable to save country changes.'));
        }
    };

    return (
        <section className="mx-auto max-w-5xl">
            <header className="mb-6">
                <h1 className="text-2xl font-bold text-gray-900 md:text-[32px]">
                    {t('countryManagement.title', 'Country Management')}
                </h1>
                <p className="mt-2 text-sm text-gray-600">
                    {t('countryManagement.subtitle', 'Manage the countries available during restaurant registration. Deactivated countries remain visible here but are hidden from signup.')}
                </p>
            </header>

            <form onSubmit={handleCreate} className="mb-7 grid grid-cols-1 gap-4 rounded-2xl border border-purple-100 bg-purple-50/60 p-5 sm:grid-cols-[1fr_180px_auto] sm:items-end">
                <div>
                    <label htmlFor="new-country-name" className="mb-1.5 block text-sm font-medium text-gray-800">
                        {t('countryManagement.countryName', 'Country name')}
                    </label>
                    <input
                        id="new-country-name"
                        value={countryName}
                        onChange={(event) => setCountryName(event.target.value)}
                        maxLength={100}
                        required
                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-200"
                    />
                </div>
                <div>
                    <label htmlFor="new-country-code" className="mb-1.5 block text-sm font-medium text-gray-800">
                        {t('countryManagement.countryCode', 'Country code')}
                    </label>
                    <input
                        id="new-country-code"
                        value={countryCode}
                        onChange={(event) => setCountryCode(event.target.value)}
                        maxLength={10}
                        required
                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm uppercase focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-200"
                    />
                </div>
                <button
                    type="submit"
                    disabled={isBusy || !countryName.trim() || !countryCode.trim()}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-purple-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-purple-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    <Plus size={17} aria-hidden="true" />
                    {createMutation.isPending
                        ? t('countryManagement.saving', 'Saving...')
                        : t('countryManagement.addCountry', 'Add country')}
                </button>
            </form>

            <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                {isLoading ? (
                    <p className="p-6 text-sm text-gray-600">{t('countryManagement.loading', 'Loading countries...')}</p>
                ) : isError ? (
                    <div className="p-6 text-sm text-red-800" role="alert">
                        <p>{error?.message || t('countryManagement.loadError', 'Unable to load countries.')}</p>
                        <button type="button" onClick={() => refetch()} className="mt-2 font-semibold underline">
                            {t('countryManagement.retry', 'Try again')}
                        </button>
                    </div>
                ) : sortedCountries.length === 0 ? (
                    <p className="p-6 text-sm text-gray-600">{t('countryManagement.empty', 'No countries found.')}</p>
                ) : (
                    <ul className="divide-y divide-gray-100">
                        {sortedCountries.map((country) => {
                            const id = getCountryId(country);
                            const name = country.Country_name || country.name || '';
                            const code = country.code || '';
                            const active = isCountryActive(country);
                            const editing = editingId === id;
                            return (
                                <li key={id ?? `${name}-${code}`} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                                    {editing ? (
                                        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-[1fr_150px]">
                                            <input
                                                aria-label={t('countryManagement.countryName', 'Country name')}
                                                value={editingName}
                                                onChange={(event) => setEditingName(event.target.value)}
                                                maxLength={100}
                                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-200"
                                            />
                                            <input
                                                aria-label={t('countryManagement.countryCode', 'Country code')}
                                                value={editingCode}
                                                onChange={(event) => setEditingCode(event.target.value)}
                                                maxLength={10}
                                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm uppercase focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-200"
                                            />
                                        </div>
                                    ) : (
                                        <div className="flex min-w-0 items-center gap-3">
                                            <div>
                                                <p className="font-semibold text-gray-900">{name}</p>
                                                <p className="text-sm text-gray-500">{code}</p>
                                            </div>
                                            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}`}>
                                                {active
                                                    ? t('countryManagement.active', 'Active')
                                                    : t('countryManagement.inactive', 'Inactive')}
                                            </span>
                                        </div>
                                    )}
                                    <div className="flex shrink-0 flex-wrap gap-2">
                                        {editing ? (
                                            <>
                                                <button
                                                    type="button"
                                                    disabled={isBusy || !editingName.trim() || !editingCode.trim()}
                                                    onClick={() => handleSaveEdit(country)}
                                                    className="inline-flex items-center gap-1 rounded-lg bg-purple-700 px-3 py-2 text-xs font-semibold text-white hover:bg-purple-800 disabled:opacity-60"
                                                >
                                                    <Check size={14} aria-hidden="true" />
                                                    {t('countryManagement.save', 'Save')}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={resetEdit}
                                                    className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                                                >
                                                    <X size={14} aria-hidden="true" />
                                                    {t('countryManagement.cancel', 'Cancel')}
                                                </button>
                                            </>
                                        ) : (
                                            <>
                                                <button
                                                    type="button"
                                                    disabled={isBusy}
                                                    onClick={() => {
                                                        setEditingId(id);
                                                        setEditingName(name);
                                                        setEditingCode(code);
                                                    }}
                                                    className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                                                >
                                                    <Pencil size={14} aria-hidden="true" />
                                                    {t('countryManagement.edit', 'Edit')}
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={isBusy}
                                                    onClick={() => handleToggleActive(country)}
                                                    className={`inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-60 ${active ? 'border-amber-200 text-amber-800 hover:bg-amber-50' : 'border-green-200 text-green-800 hover:bg-green-50'}`}
                                                >
                                                    {active
                                                        ? <X size={14} aria-hidden="true" />
                                                        : <RotateCcw size={14} aria-hidden="true" />}
                                                    {active
                                                        ? t('countryManagement.deactivate', 'Deactivate')
                                                        : t('countryManagement.reactivate', 'Reactivate')}
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={isBusy}
                                                    onClick={() => handleDelete(country)}
                                                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                                                >
                                                    <Trash2 size={14} aria-hidden="true" />
                                                    {t('countryManagement.delete', 'Delete')}
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </section>
    );
};

export default CountryManagementTab;
