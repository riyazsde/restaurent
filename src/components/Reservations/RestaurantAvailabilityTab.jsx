import React, { useEffect, useState } from 'react';
import { FiCalendar, FiClock, FiRefreshCw } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { useRestaurant } from '../../hooks/queries/usePos';
import {
    useGenerateCategorySlots,
    useGetGeneratedSlotsMutation,
    useSaveAvailability
} from '../../hooks/queries/useReservations';
import { extractGeneratedReservationSlots } from '../../utils/reservationSlotUtils';

const WEEKDAYS = [
    { value: 'Monday', key: 'monday' },
    { value: 'Tuesday', key: 'tuesday' },
    { value: 'Wednesday', key: 'wednesday' },
    { value: 'Thursday', key: 'thursday' },
    { value: 'Friday', key: 'friday' },
    { value: 'Saturday', key: 'saturday' },
    { value: 'Sunday', key: 'sunday' }
];

const INITIAL_PERIODS = {
    morning: { from: '09:00', to: '12:00' },
    lunch: { from: '12:00', to: '17:00' },
    dinner: { from: '17:00', to: '22:00' }
};

const toInputTime = (value) => {
    const time = String(value || '').trim();
    const match = time.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
    if (!match) return '';

    let hours = Number(match[1]);
    if (match[3]) {
        hours %= 12;
        if (match[3].toUpperCase() === 'PM') hours += 12;
    }
    if (hours > 23 || Number(match[2]) > 59) return '';
    return `${String(hours).padStart(2, '0')}:${match[2]}`;
};

const toApiTime = (value) => {
    const match = String(value || '').match(/^(\d{2}):(\d{2})$/);
    if (!match) return '';
    const hours = Number(match[1]);
    const minutes = match[2];
    const period = hours >= 12 ? 'PM' : 'AM';
    return `${String(hours % 12 || 12).padStart(2, '0')}:${minutes} ${period}`;
};

const getResponseData = (response) => response?.data?.data ?? response?.data ?? response;

const RestaurantAvailabilityTab = ({ tableOptions = [] }) => {
    const { t } = useTranslation('reservation');
    const {
        data: profile,
        isLoading: isLoadingProfile,
        isError: isProfileError,
        refetch: refetchProfile
    } = useRestaurant();
    const saveAvailabilityMutation = useSaveAvailability();
    const generateCategorySlotsMutation = useGenerateCategorySlots();
    const getGeneratedSlotsMutation = useGetGeneratedSlotsMutation();

    const [form, setForm] = useState({
        store_name: '',
        address: '',
        email: '',
        phone: '',
        currency: '',
        working_days: [],
        opening_time: '',
        closing_time: '',
        slot_duration: 60
    });
    const [periods, setPeriods] = useState(INITIAL_PERIODS);
    const [categoryInterval, setCategoryInterval] = useState(60);
    const [selectedTableId, setSelectedTableId] = useState('');
    const [availabilityDays, setAvailabilityDays] = useState([]);
    const [isCheckingAvailability, setIsCheckingAvailability] = useState(false);

    const restaurantDetails = profile?.data ?? profile;

    useEffect(() => {
        if (!restaurantDetails) return;
        setForm({
            store_name: restaurantDetails.store_name || restaurantDetails.storeName || restaurantDetails.restaurant_name || '',
            address: restaurantDetails.address || '',
            email: restaurantDetails.email || '',
            phone: restaurantDetails.phone || restaurantDetails.Phone_Number || '',
            currency: restaurantDetails.currency || '',
            working_days: Array.isArray(restaurantDetails.working_days) ? restaurantDetails.working_days : [],
            opening_time: toInputTime(restaurantDetails.opening_time),
            closing_time: toInputTime(restaurantDetails.closing_time),
            slot_duration: Number(restaurantDetails.slot_duration) || 60
        });
    }, [restaurantDetails]);

    const updateForm = (field, value) => {
        setForm((current) => ({ ...current, [field]: value }));
    };

    const handleWorkingDayChange = (day) => {
        setForm((current) => ({
            ...current,
            working_days: current.working_days.includes(day)
                ? current.working_days.filter((value) => value !== day)
                : [...current.working_days, day]
        }));
    };

    const handleSaveAvailability = async (event) => {
        event.preventDefault();
        if (!form.store_name.trim() || !form.address.trim() || !form.email.trim()
            || !form.phone.trim() || !form.currency.trim()) {
            toast.error(t('availability.requiredProfileFields'));
            return;
        }
        if (form.working_days.length === 0) {
            toast.error(t('availability.selectWorkingDay'));
            return;
        }
        if (!form.opening_time || !form.closing_time || form.closing_time === form.opening_time) {
            toast.error(t('availability.invalidHours'));
            return;
        }
        if (!Number.isInteger(Number(form.slot_duration)) || Number(form.slot_duration) <= 0) {
            toast.error(t('availability.invalidDuration'));
            return;
        }

        const payload = {
            store_name: form.store_name.trim(),
            address: form.address.trim(),
            email: form.email.trim(),
            phone: form.phone.trim(),
            currency: form.currency.trim().toUpperCase(),
            working_days: WEEKDAYS
                .map(({ value }) => value)
                .filter((day) => form.working_days.includes(day)),
            opening_time: toApiTime(form.opening_time),
            closing_time: toApiTime(form.closing_time),
            slot_duration: Number(form.slot_duration),
            Status: true
        };

        try {
            const response = await saveAvailabilityMutation.mutateAsync(payload);
            if (response?.success === false) {
                throw new Error(response.message || t('availability.saveError'));
            }
            await refetchProfile();
            toast.success(t('availability.saveSuccess'));
        } catch (error) {
            toast.error(error.message || t('availability.saveError'));
        }
    };

    const handleGenerateCategorySlots = async (event) => {
        event.preventDefault();
        const invalidPeriod = Object.values(periods).some(({ from, to }) => (
            !from || !to || to <= from
        ));
        if (invalidPeriod || !Number.isInteger(Number(categoryInterval)) || Number(categoryInterval) <= 0) {
            toast.error(t('availability.invalidCategorySlots'));
            return;
        }

        const payload = {
            interval_minutes: Number(categoryInterval),
            periods: Object.fromEntries(
                Object.entries(periods).map(([period, times]) => [
                    period,
                    { from: toApiTime(times.from), to: toApiTime(times.to) }
                ])
            )
        };

        try {
            const response = await generateCategorySlotsMutation.mutateAsync(payload);
            if (response?.success === false) {
                throw new Error(response.message || t('availability.generateError'));
            }
            toast.success(t('availability.generateSuccess', {
                count: response?.created_count ?? response?.count ?? 0
            }));
        } catch (error) {
            toast.error(error.message || t('availability.generateError'));
        }
    };

    const handleCheckAvailability = async () => {
        const tableOption = tableOptions.find((option) => String(option.id) === selectedTableId);
        if (!tableOption) {
            toast.error(t('availability.selectTable'));
            return;
        }

        setIsCheckingAvailability(true);
        setAvailabilityDays([]);
        try {
            const response = await getGeneratedSlotsMutation.mutateAsync({
                tableId: tableOption.tableId
            });
            if (response?.success === false) {
                throw new Error(response.message || t('availability.checkError'));
            }
            const data = getResponseData(response);
            const generatedDays = Array.isArray(data?.generated_slots) ? data.generated_slots : [];
            const days = generatedDays.map((day) => ({
                date: day.date,
                day: day.day,
                slots: extractGeneratedReservationSlots([day], '').map((slot) => {
                    const tableAvailability = Array.isArray(slot.tables)
                        ? slot.tables.find((table) => String(table.table_id ?? table.Table_id) === String(tableOption.tableId))
                        : null;
                    const available = Array.isArray(slot.tables)
                        ? tableAvailability?.available === true
                        : slot.available === true;
                    return {
                        time: slot.slots_time || slot.time || '',
                        available
                    };
                })
            }));
            setAvailabilityDays(days);
        } catch (error) {
            toast.error(error.message || t('availability.checkError'));
        } finally {
            setIsCheckingAvailability(false);
        }
    };

    const updatePeriod = (period, field, value) => {
        setPeriods((current) => ({
            ...current,
            [period]: { ...current[period], [field]: value }
        }));
    };

    const inputClassName = 'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 focus:border-purple-500 focus:outline-none focus:ring-1 focus:ring-purple-500';
    const isSaving = saveAvailabilityMutation.isPending;
    const isGenerating = generateCategorySlotsMutation.isPending;
    const isProfileAvailable = Boolean(restaurantDetails?.Store_id || restaurantDetails?.store_name);
    const closesNextDay = Boolean(
        form.opening_time && form.closing_time
        && form.closing_time < form.opening_time
    );

    return (
        <div className="space-y-6 pt-2">
            <section className="rounded-2xl border border-purple-100 bg-white p-5 shadow-sm sm:p-6">
                <div className="mb-5 flex items-start gap-3">
                    <span className="rounded-xl bg-purple-50 p-3 text-purple-700"><FiClock size={20} /></span>
                    <div>
                        <h3 className="text-lg font-bold text-gray-900">{t('availability.title')}</h3>
                        <p className="mt-1 text-sm text-gray-500">{t('availability.description')}</p>
                    </div>
                </div>

                {isLoadingProfile ? (
                    <p className="text-sm text-gray-500">{t('availability.loading')}</p>
                ) : isProfileError ? (
                    <div className="flex flex-wrap items-center gap-3 text-sm text-red-700" role="alert">
                        <span>{t('availability.loadError')}</span>
                        <button
                            type="button"
                            onClick={() => refetchProfile()}
                            className="font-semibold underline"
                        >
                            {t('availability.retry')}
                        </button>
                    </div>
                ) : (
                    <form onSubmit={handleSaveAvailability} className="space-y-5">
                        {!isProfileAvailable && (
                            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                                {t('availability.profileRequired')}
                            </p>
                        )}
                        <div className="grid gap-4 sm:grid-cols-2">
                            {[
                                ['store_name', 'storeName', 'text'],
                                ['address', 'address', 'text'],
                                ['email', 'email', 'email'],
                                ['phone', 'phone', 'tel'],
                                ['currency', 'currency', 'text']
                            ].map(([field, label, type]) => (
                                <label key={field} className="space-y-1.5 text-sm font-medium text-gray-700">
                                    <span>{t(`availability.fields.${label}`)}</span>
                                    <input
                                        type={type}
                                        required
                                        value={form[field]}
                                        onChange={(event) => updateForm(field, event.target.value)}
                                        className={inputClassName}
                                    />
                                </label>
                            ))}
                        </div>

                        <fieldset>
                            <legend className="mb-2 text-sm font-semibold text-gray-800">
                                {t('availability.workingDays')}
                            </legend>
                            <div className="flex flex-wrap gap-2">
                                {WEEKDAYS.map(({ value, key }) => (
                                    <label
                                        key={value}
                                        className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors ${
                                            form.working_days.includes(value)
                                                ? 'border-purple-300 bg-purple-50 font-medium text-purple-900'
                                                : 'border-gray-200 bg-white text-gray-700 hover:border-purple-200 hover:bg-gray-50'
                                        }`}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={form.working_days.includes(value)}
                                            onChange={() => handleWorkingDayChange(value)}
                                            className="h-4 w-4 accent-purple-700"
                                        />
                                        {t(`availability.days.${key}`)}
                                    </label>
                                ))}
                            </div>
                        </fieldset>

                        <div className="grid gap-4 sm:grid-cols-3">
                            <label className="space-y-1.5 text-sm font-medium text-gray-700">
                                <span>{t('availability.fields.openingTime')}</span>
                                <input
                                    type="time"
                                    required
                                    value={form.opening_time}
                                    onChange={(event) => updateForm('opening_time', event.target.value)}
                                    className={inputClassName}
                                />
                            </label>
                            <label className="space-y-1.5 text-sm font-medium text-gray-700">
                                <span>{t('availability.fields.closingTime')}</span>
                                <input
                                    type="time"
                                    required
                                    value={form.closing_time}
                                    onChange={(event) => updateForm('closing_time', event.target.value)}
                                    className={inputClassName}
                                />
                                {closesNextDay && (
                                    <span role="status" className="flex items-center gap-1.5 text-xs font-medium text-purple-700">
                                        <FiClock aria-hidden="true" />
                                        {t('availability.closesNextDay')}
                                    </span>
                                )}
                            </label>
                            <label className="space-y-1.5 text-sm font-medium text-gray-700">
                                <span>{t('availability.fields.slotDuration')}</span>
                                <input
                                    type="number"
                                    min="1"
                                    step="1"
                                    required
                                    value={form.slot_duration}
                                    onChange={(event) => updateForm('slot_duration', event.target.value)}
                                    className={inputClassName}
                                />
                            </label>
                        </div>

                        <button
                            type="submit"
                            disabled={isSaving}
                            className="rounded-xl bg-gradient-to-r from-purple-800 to-rose-700 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:shadow-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {isSaving ? t('availability.saving') : t('availability.save')}
                        </button>
                    </form>
                )}
            </section>

            <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="mb-5 flex items-start gap-3">
                    <span className="rounded-xl bg-rose-50 p-3 text-rose-700"><FiCalendar size={20} /></span>
                    <div>
                        <h3 className="text-lg font-bold text-gray-900">{t('availability.categoryTitle')}</h3>
                        <p className="mt-1 text-sm text-gray-500">{t('availability.categoryDescription')}</p>
                    </div>
                </div>
                <form onSubmit={handleGenerateCategorySlots} className="space-y-4">
                    <label className="block max-w-xs space-y-1.5 text-sm font-medium text-gray-700">
                        <span>{t('availability.fields.categoryInterval')}</span>
                        <input
                            type="number"
                            min="1"
                            step="1"
                            required
                            value={categoryInterval}
                            onChange={(event) => setCategoryInterval(event.target.value)}
                            className={inputClassName}
                        />
                    </label>
                    <div className="grid gap-4 lg:grid-cols-3">
                        {Object.entries(periods).map(([period, times]) => (
                            <fieldset key={period} className="rounded-xl border border-gray-200 p-4">
                                <legend className="px-1 text-sm font-semibold text-gray-800">
                                    {t(`availability.periods.${period}`)}
                                </legend>
                                <div className="grid grid-cols-2 gap-3">
                                    {['from', 'to'].map((field) => (
                                        <label key={field} className="space-y-1 text-xs font-medium text-gray-600">
                                            <span>{t(`availability.fields.${field}`)}</span>
                                            <input
                                                type="time"
                                                required
                                                value={times[field]}
                                                onChange={(event) => updatePeriod(period, field, event.target.value)}
                                                className={inputClassName}
                                            />
                                        </label>
                                    ))}
                                </div>
                            </fieldset>
                        ))}
                    </div>
                    <button
                        type="submit"
                        disabled={isGenerating}
                        className="rounded-lg border border-purple-700 px-5 py-2.5 text-sm font-semibold text-purple-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {isGenerating ? t('availability.generating') : t('availability.generate')}
                    </button>
                </form>
            </section>

            <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="mb-5 flex items-start gap-3">
                    <span className="rounded-xl bg-blue-50 p-3 text-blue-700"><FiRefreshCw size={20} /></span>
                    <div>
                        <h3 className="text-lg font-bold text-gray-900">{t('availability.previewTitle')}</h3>
                        <p className="mt-1 text-sm text-gray-500">{t('availability.previewDescription')}</p>
                    </div>
                </div>
                <div className="flex flex-col gap-3 sm:flex-row">
                    <select
                        value={selectedTableId}
                        onChange={(event) => setSelectedTableId(event.target.value)}
                        className={inputClassName}
                    >
                        <option value="">{t('availability.selectTable')}</option>
                        {tableOptions.map((option) => (
                            <option key={option.id} value={option.id}>{option.label}</option>
                        ))}
                    </select>
                    <button
                        type="button"
                        onClick={handleCheckAvailability}
                        disabled={isCheckingAvailability || !tableOptions.length}
                        className="shrink-0 rounded-lg bg-gray-900 px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {isCheckingAvailability ? t('availability.checking') : t('availability.check')}
                    </button>
                </div>
                {availabilityDays.length > 0 ? (
                    <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {availabilityDays.map((day, index) => (
                            <div key={`${day.date}-${index}`} className="rounded-xl border border-gray-200 p-4">
                                <h4 className="mb-3 font-semibold text-gray-900">{day.day} · {day.date}</h4>
                                {day.slots.length ? (
                                    <ul className="space-y-2">
                                        {day.slots.map((slot, slotIndex) => (
                                            <li
                                                key={`${slot.time}-${slotIndex}`}
                                                className={`flex justify-between gap-2 text-sm ${slot.available ? 'text-green-700' : 'text-gray-400'}`}
                                            >
                                                <span>{slot.time || t('availability.unknownTime')}</span>
                                                <span>{slot.available ? t('availability.available') : t('availability.unavailable')}</span>
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className="text-sm text-gray-500">{t('availability.noSlots')}</p>
                                )}
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="mt-4 text-sm text-gray-500">{t('availability.noPreview')}</p>
                )}
            </section>
        </div>
    );
};

export default RestaurantAvailabilityTab;
