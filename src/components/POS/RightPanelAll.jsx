/* eslint-disable jsx-a11y/alt-text */
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import bill from '../assets/bill.svg'
import { FaSearch, FaPrint, FaUtensils, FaEdit } from 'react-icons/fa';
import { FaMinus, FaPlus, FaTrashAlt } from "react-icons/fa";
import { FaCalendarAlt, FaChevronLeft, FaChevronRight, FaCheck, FaMoon, FaSun } from 'react-icons/fa';
import { MdNotes } from 'react-icons/md';
import { IoMdClose } from 'react-icons/io';
import { MdKeyboardArrowDown } from 'react-icons/md';
import { IoCheckmarkCircle } from 'react-icons/io5';
import { toast } from 'react-toastify';
import { Link } from 'react-router-dom';
import { usePaymentOptions, useCreatePayment, useCreatePosOrder, useTaxSetup, useRestaurant } from '../../hooks/queries/usePos';
import { useGeneratedSlots } from '../../hooks/queries/useSlots';
import useAuthStore from '../../store/authStore';
import { useCustomers, useCreateCustomer, useUpdateCustomer, useSearchCustomersMutation } from '../../hooks/queries/useCustomers';
import { useTables } from '../../hooks/queries/useTables';
import { useKitchenStations, useSendToKitchen } from '../../hooks/queries/useKitchen';
import { useOrders } from '../../hooks/queries/useOrders';
import { useReservations } from '../../hooks/queries/useReservations';
import posService from '../../services/posService';
import { clearPosOrderRequest, preparePosOrderRequest } from './utils/posDraftStorage';
import Dropdown from '../common/Dropdown';
import PosTablePicker from './PosTablePicker';
import { useTranslation } from 'react-i18next';
import { useDragScroll } from './hooks/useDragScroll';
import { normalizeDiningOption } from '../../utils/diningOption';
import {
    formatReceiptDate,
    validatePhoneNumber as helperValidatePhone,
    calculateItemPrices,
    calculateCartTotals,
    calculatePosTaxBreakdown,
    buildPosOrderPayload,
    formatCurrency,
    getVariantName,
    getAddonName,
    getPosOrderErrorMessage,
    getPosTaxSetup,
    getPosTaxMappingIssues,
    shouldRequireDineInSlot,
    flattenAvailablePosSlots,
    hasSamePosOrderExceptSlot
} from './utils/posHelpers';
import PosCheckoutModal from './modals/PosCheckoutModal';
import invoiceService from '../../services/invoiceService';
import { buildCustomerPayload } from '../../utils/customerPayload';
import InvoiceViewModal from '../Invoice/InvoiceViewModal';
import {
    buildGeneratedPosInvoicePreview,
    getDefaultDiningOption
} from './utils/posBilling';
import { getCustomerDateOfBirth, getLatestDateOfBirth, isAtLeastAge } from '../../utils/customerPayload';
import { getPosTableId } from './utils/tablePickerUtils';

/* ------------------------------------------------------------------ */
/* Inline component: SlotPicker                                       */
/* ------------------------------------------------------------------ */
const SLOT_TYPE_LABELS = {
    morning: { icon: FaSun, color: 'bg-green-50 text-green-800 border-green-100', accent: 'text-green-700' },
    lunch: { icon: FaUtensils, color: 'bg-amber-50 text-amber-800 border-amber-100', accent: 'text-amber-700' },
    dinner: { icon: FaMoon, color: 'bg-violet-50 text-violet-800 border-violet-100', accent: 'text-violet-700' },
};
const normalizeSlotType = (value) => String(value || 'other')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]*slots?$/, '');
const getCalendarDate = (value) => {
    const dateText = String(value || '');
    const dateOnly = dateText.match(/^(\d{4}-\d{2}-\d{2})/);
    return new Date(dateOnly ? `${dateOnly[1]}T12:00:00` : dateText);
};

const TaxBreakdownDisplay = ({ breakdown, amount, rate, currency, t }) => {
    if (!Array.isArray(breakdown) || breakdown.length === 0) {
        return (
            <div className="flex justify-between text-sm">
                <span className="text-gray-600">
                    {rate > 0
                        ? t('taxRate', { rate, defaultValue: 'Tax ({{rate}}%)' })
                        : t('tax', 'Tax')}:
                </span>
                <span className="font-medium">{formatCurrency(amount, currency)}</span>
            </div>
        );
    }

    return (
        <div className="space-y-1">
            {breakdown.map((tax, index) => {
                const label = tax.title
                    ? t('taxNamedRate', {
                        name: tax.title,
                        rate: tax.rate,
                        defaultValue: '{{name}} ({{rate}}%)'
                    })
                    : t('taxRate', { rate: tax.rate, defaultValue: 'Tax ({{rate}}%)' });
                return (
                    <div key={tax.id || `${tax.title}-${tax.rate}-${index}`}>
                        <div className="flex justify-between text-sm">
                            <span className="text-gray-600">{label}:</span>
                            <span className="font-medium">{formatCurrency(tax.taxAmount, currency)}</span>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

const SlotChip = ({ slot, selected, onSelect }) => {
    return (
        <button
            type="button"
            onClick={() => onSelect(selected ? null : slot)}
            title={slot.slots_time}
            aria-pressed={selected}
            className={[
                'relative min-h-[46px] rounded-xl border-2 px-2 py-2 text-xs sm:text-sm font-semibold transition-all',
                selected
                    ? 'border-transparent bg-gradient-to-r from-[#9E2880] to-[#C1436E] text-white shadow-sm'
                    : 'bg-white text-slate-900 border-slate-200 hover:border-[#C1436E] hover:bg-[#FCF5F9]',
            ].join(' ')}
        >
            <span>{slot.slots_time}</span>
            {selected && <FaCheck className="absolute right-3 top-1/2 -translate-y-1/2" aria-hidden="true" />}
        </button>
    );
};

const SlotPicker = ({
    availableSlots = [],
    hasConfiguredSlots,
    loading,
    error,
    tableId,
    selectedSlot,
    onSelectSlot,
}) => {
    const { t, i18n } = useTranslation(['pos', 'common']);
    const [selectedDate, setSelectedDate] = useState(selectedSlot?.date || '');
    const [visibleStart, setVisibleStart] = useState(0);
    const [isCalendarOpen, setIsCalendarOpen] = useState(false);
    const [isMonthMenuOpen, setIsMonthMenuOpen] = useState(false);
    const monthPickerRef = useRef(null);

    const slotsByDate = useMemo(() => {
        const groupedSlots = new Map();
        availableSlots.forEach((slot) => {
            const dateGroup = groupedSlots.get(slot.date) || {
                date: slot.date,
                day: slot.day,
                slots: [],
            };
            dateGroup.slots.push(slot);
            groupedSlots.set(slot.date, dateGroup);
        });
        return Array.from(groupedSlots.values());
    }, [availableSlots]);

    useEffect(() => {
        if (selectedSlot?.date && slotsByDate.some((group) => group.date === selectedSlot.date)) {
            setSelectedDate(selectedSlot.date);
        } else if (!slotsByDate.some((group) => group.date === selectedDate)) {
            setSelectedDate(slotsByDate[0]?.date || '');
        }
    }, [selectedDate, selectedSlot?.date, slotsByDate]);

    useEffect(() => {
        const selectedIndex = slotsByDate.findIndex((group) => group.date === selectedSlot?.date);
        if (selectedIndex >= 0 && (selectedIndex < visibleStart || selectedIndex >= visibleStart + 7)) {
            setVisibleStart(Math.floor(selectedIndex / 7) * 7);
        }
    }, [selectedSlot?.date, slotsByDate, visibleStart]);

    useEffect(() => {
        setIsCalendarOpen(false);
        setIsMonthMenuOpen(false);
    }, [tableId]);

    useEffect(() => {
        if (!isCalendarOpen) return undefined;
        const closeOnEscape = (event) => {
            if (event.key === 'Escape') {
                if (isMonthMenuOpen) {
                    setIsMonthMenuOpen(false);
                } else {
                    setIsCalendarOpen(false);
                }
            }
        };
        window.addEventListener('keydown', closeOnEscape);
        return () => window.removeEventListener('keydown', closeOnEscape);
    }, [isCalendarOpen, isMonthMenuOpen]);

    useEffect(() => {
        if (!isMonthMenuOpen) return undefined;
        const closeOnOutsideClick = (event) => {
            if (!monthPickerRef.current?.contains(event.target)) setIsMonthMenuOpen(false);
        };
        document.addEventListener('mousedown', closeOnOutsideClick);
        return () => document.removeEventListener('mousedown', closeOnOutsideClick);
    }, [isMonthMenuOpen]);

    if (!tableId) {
        return (
            <div className="mb-3 text-[11px] text-gray-500 italic px-2 py-2 bg-gray-50 rounded-lg">
                {t('selectTableFirst', 'Select a table to see available time slots')}
            </div>
        );
    }
    if (loading) {
        return (
            <div className="mb-3 text-[11px] text-gray-500 px-2 py-2 bg-gray-50 rounded-lg animate-pulse">
                {t('loadingSlots', 'Loading slots...')}
            </div>
        );
    }
    if (error) {
        return (
            <div className="mb-3 text-[11px] text-red-600 px-2 py-2 bg-red-50 rounded-lg">
                <p>{t('slotsError', 'Unable to load slots. If this is a new restaurant, set up working hours and booking slots in Reservations, then try again.')}</p>
                {!hasConfiguredSlots && (
                    <Link
                        to="/dashboard/reservations"
                        state={{ reservationsTab: 'availability' }}
                        className="inline-block mt-1 text-purple-700 underline hover:text-purple-900"
                    >
                        {t('createSlotsLink', 'Create working hours and slots')}
                    </Link>
                )}
            </div>
        );
    }
    if (availableSlots.length === 0) {
        if (hasConfiguredSlots) {
            return (
                <div className="mb-3 text-[11px] text-gray-500 px-2 py-2 bg-gray-50 rounded-lg">
                    {t('noSlots', 'No slots available for this table')}
                </div>
            );
        }
        return (
            <div className="mb-3 text-[11px] text-gray-600 px-2 py-2 bg-gray-50 rounded-lg">
                <p>{t('noSlotsConfigured', 'Working hours and booking slots are not set up yet. Create working hours in Reservations to show available dine-in times. You can still send this order without a slot.')}</p>
                <Link
                    to="/dashboard/reservations"
                    state={{ reservationsTab: 'availability' }}
                    className="inline-block mt-1 text-purple-700 underline hover:text-purple-900"
                >
                    {t('manageSlots', 'Set up working hours and slots')}
                </Link>
            </div>
        );
    }

    const visibleDays = slotsByDate.slice(visibleStart, visibleStart + 7);
    const selectedDateGroup = slotsByDate.find((group) => group.date === selectedDate);
    const selectedDateValue = selectedDate
        ? getCalendarDate(selectedDate)
        : null;
    const locale = String(i18n.resolvedLanguage || i18n.language || 'en').startsWith('en')
        ? 'en-GB'
        : i18n.resolvedLanguage || i18n.language || 'fr-FR';
    const monthLabel = selectedDateValue && !Number.isNaN(selectedDateValue.getTime())
        ? new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(selectedDateValue)
        : '';
    const dateLabel = selectedDateValue && !Number.isNaN(selectedDateValue.getTime())
        ? new Intl.DateTimeFormat(locale, { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }).format(selectedDateValue)
        : selectedDate;
    const availableMonths = Array.from(new Set(slotsByDate.map((group) => String(group.date).slice(0, 7))));
    const selectedMonth = String(selectedDate || '').slice(0, 7);
    const maxVisibleStart = Math.max(0, slotsByDate.length - 7);

    return (
        <>
            <button
                type="button"
                onClick={() => setIsCalendarOpen(true)}
                className="mb-3 flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-3 text-left shadow-sm transition hover:border-[#C1436E] hover:bg-[#FCF5F9]"
            >
                <span className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F6EEF5] text-[#9E2880]">
                        <FaCalendarAlt />
                    </span>
                    <span className="min-w-0">
                        <span className="block text-sm font-bold text-slate-900">
                            {selectedSlot
                                ? `${t('bookSlotTitle', 'Book a Slot')} · ${selectedSlot.slots_time || selectedSlot.time}`
                                : t('bookSlotTitle', 'Book a Slot')}
                        </span>
                        <span className="block truncate text-xs text-slate-500">
                            {selectedSlot
                                ? `${selectedSlot.day || selectedSlot.date}, ${selectedSlot.date}`
                                : t('bookSlotSubtitle', 'Choose a date and preferred time slot')}
                        </span>
                    </span>
                </span>
                <FaChevronRight className="ml-2 shrink-0 text-sm text-slate-500" aria-hidden="true" />
            </button>

            {isCalendarOpen && (
                <div
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3 sm:p-6"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            setIsCalendarOpen(false);
                            setIsMonthMenuOpen(false);
                        }
                    }}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="pos-book-slot-title"
                        className="max-h-[94vh] w-full max-w-[900px] overflow-y-auto rounded-[24px] bg-[#f6f8fd] px-4 py-4 shadow-2xl sm:px-8 sm:py-6"
                    >
                        <div className="w-full max-w-[850px]">
                            <header className="mb-5 flex items-center gap-4">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsCalendarOpen(false);
                                        setIsMonthMenuOpen(false);
                                    }}
                                    aria-label={t('backToOrder', 'Back to order')}
                                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-slate-900 shadow-sm transition hover:bg-slate-100"
                                >
                                    <FaChevronLeft className="text-lg" />
                                </button>
                                <div className="min-w-0 flex-1">
                                    <h2 id="pos-book-slot-title" className="text-2xl font-extrabold leading-tight text-slate-950 sm:text-3xl">
                                        {t('bookSlotTitle', 'Book a Slot')}
                                    </h2>
                                    <p className="text-sm font-medium text-slate-700 sm:text-base">
                                        {t('bookSlotSubtitle', 'Choose a date and preferred time slot')}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsCalendarOpen(false);
                                        setIsMonthMenuOpen(false);
                                    }}
                                    aria-label={t('closeSlotModal', 'Close')}
                                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-slate-700 shadow-sm transition hover:bg-slate-100 hover:text-slate-950"
                                >
                                    <IoMdClose className="text-xl" aria-hidden="true" />
                                </button>
                            </header>

                            <section className="mb-4 rounded-[24px] border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                                <div className="mb-3 flex items-center justify-between">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const nextStart = Math.max(0, visibleStart - 7);
                                            setVisibleStart(nextStart);
                                            const nextDate = slotsByDate[nextStart]?.date;
                                            if (nextDate) {
                                                setSelectedDate(nextDate);
                                                if (selectedSlot?.date !== nextDate) onSelectSlot(null);
                                            }
                                        }}
                                        disabled={visibleStart === 0}
                                        aria-label={t('previousSlotDates', 'Previous dates')}
                                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-50 text-slate-900 transition hover:bg-slate-100 disabled:opacity-40"
                                    >
                                        <FaChevronLeft />
                                    </button>
                                    <div className="relative" ref={monthPickerRef}>
                                        <button
                                            type="button"
                                            aria-expanded={isMonthMenuOpen}
                                            aria-controls="pos-slot-month-options"
                                            aria-label={t('chooseSlotMonth', 'Choose month')}
                                            onClick={() => setIsMonthMenuOpen((open) => !open)}
                                            className="flex h-12 min-w-0 items-center gap-3 rounded-full border border-slate-200 bg-white px-4 text-slate-950 shadow-sm transition hover:border-[#C1436E] hover:bg-[#FCF5F9] focus:outline-none focus:ring-2 focus:ring-[#C1436E]/30"
                                        >
                                            <FaCalendarAlt className="shrink-0 text-lg text-[#9E2880]" aria-hidden="true" />
                                            <span className="max-w-[210px] truncate text-base font-bold sm:text-lg">
                                                {monthLabel || t('chooseSlotMonth', 'Choose month')}
                                            </span>
                                            <MdKeyboardArrowDown
                                                aria-hidden="true"
                                                className={`shrink-0 text-xl text-slate-600 transition-transform ${isMonthMenuOpen ? 'rotate-180' : ''}`}
                                            />
                                        </button>
                                        {isMonthMenuOpen && (
                                            <div
                                                id="pos-slot-month-options"
                                                role="group"
                                                aria-label={t('chooseSlotMonth', 'Choose month')}
                                                className="absolute left-0 top-full z-30 mt-2 max-h-60 w-64 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl"
                                            >
                                                {availableMonths.map((month) => {
                                                    const monthDate = getCalendarDate(`${month}-01`);
                                                    const label = Number.isNaN(monthDate.getTime())
                                                        ? month
                                                        : new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(monthDate);
                                                    const isSelectedMonth = month === selectedMonth;
                                                    return (
                                                        <button
                                                            key={month}
                                                            type="button"
                                                            aria-pressed={isSelectedMonth}
                                                            onClick={() => {
                                                                const monthIndex = slotsByDate.findIndex(
                                                                    (group) => String(group.date).slice(0, 7) === month
                                                                );
                                                                if (monthIndex >= 0) {
                                                                    const monthDateValue = slotsByDate[monthIndex].date;
                                                                    setVisibleStart(monthIndex);
                                                                    setSelectedDate(monthDateValue);
                                                                    if (selectedSlot?.date !== monthDateValue) onSelectSlot(null);
                                                                }
                                                                setIsMonthMenuOpen(false);
                                                            }}
                                                            className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition-colors ${
                                                                isSelectedMonth
                                                                    ? 'bg-gradient-to-r from-[#9E2880] to-[#C1436E] text-white'
                                                                    : 'text-slate-700 hover:bg-[#FCF5F9] hover:text-[#9E2880]'
                                                            }`}
                                                        >
                                                            <span>{label}</span>
                                                            {isSelectedMonth && <FaCheck aria-hidden="true" className="ml-3 shrink-0" />}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const nextStart = Math.min(maxVisibleStart, visibleStart + 7);
                                            setVisibleStart(nextStart);
                                            const nextDate = slotsByDate[nextStart]?.date;
                                            if (nextDate) {
                                                setSelectedDate(nextDate);
                                                if (selectedSlot?.date !== nextDate) onSelectSlot(null);
                                            }
                                        }}
                                        disabled={visibleStart >= maxVisibleStart}
                                        aria-label={t('nextSlotDates', 'Next dates')}
                                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-50 text-slate-900 transition hover:bg-slate-100 disabled:opacity-40"
                                    >
                                        <FaChevronRight />
                                    </button>
                                </div>
                                <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                                    {visibleDays.map((dateGroup) => {
                                        const date = getCalendarDate(dateGroup.date);
                                        const isValidDate = !Number.isNaN(date.getTime());
                                        const weekday = isValidDate
                                            ? new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(date)
                                            : dateGroup.day || dateGroup.date;
                                        const dayNumber = isValidDate
                                            ? new Intl.DateTimeFormat(locale, { day: 'numeric' }).format(date)
                                            : dateGroup.date;
                                        const isSelected = selectedDate === dateGroup.date;
                                        return (
                                            <button
                                                key={dateGroup.date}
                                                type="button"
                                                aria-pressed={isSelected}
                                                onClick={() => {
                                                    setSelectedDate(dateGroup.date);
                                                    if (selectedSlot?.date !== dateGroup.date) onSelectSlot(null);
                                                }}
                                                className={[
                                                    'flex min-h-[72px] min-w-0 flex-col items-center justify-center rounded-2xl px-1 py-2 transition-all sm:min-h-[80px]',
                                                    isSelected
                                                        ? 'bg-gradient-to-br from-[#9E2880] to-[#C1436E] font-semibold text-white shadow-[0_8px_18px_rgba(158,40,128,0.2)]'
                                                        : 'bg-slate-50 text-slate-800 hover:bg-[#FCF5F9]'
                                                ].join(' ')}
                                            >
                                                <span className="text-[10px] sm:text-sm">{weekday}</span>
                                                <span className="mt-1 text-lg font-bold sm:text-2xl">{dayNumber}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </section>

                            <section className="rounded-[24px] border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                                <h3 className="mb-4 text-lg font-extrabold text-slate-950 sm:text-xl">
                                    {selectedDateGroup
                                        ? t('availableSlotsForDate', 'Available slots for {{date}}', { date: dateLabel })
                                        : t('noSlotsForDate', 'No slots available for this date')}
                                </h3>
                                <div className="space-y-5">
                                    {selectedDateGroup && [...new Set(selectedDateGroup.slots.map((slot) => (
                                        normalizeSlotType(slot.slot_type)
                                    )))].map((type) => {
                                        const list = selectedDateGroup.slots.filter(
                                            (slot) => normalizeSlotType(slot.slot_type) === type
                                        );
                                        const style = SLOT_TYPE_LABELS[type] || {
                                            icon: FaCalendarAlt,
                                            color: 'bg-slate-50 text-slate-800',
                                            accent: 'text-slate-700'
                                        };
                                        const TypeIcon = style.icon;
                                        const firstParts = String(list[0]?.slots_time || '').split(/\s*[-–—]\s*/);
                                        const lastParts = String(list[list.length - 1]?.slots_time || '').split(/\s*[-–—]\s*/);
                                        const timeRange = firstParts[0] && lastParts.length > 1
                                            ? `${firstParts[0]} – ${lastParts[lastParts.length - 1]}`
                                            : '';
                                        return (
                                            <section key={type}>
                                                <div className={`mb-2 flex min-h-10 items-center justify-between gap-2 rounded-xl px-3 py-2 ${style.color}`}>
                                                    <div className="flex min-w-0 items-center gap-2">
                                                        <TypeIcon className={`shrink-0 text-lg ${style.accent}`} />
                                                        <span className="truncate text-sm font-bold sm:text-base">
                                                            {t(
                                                                `slotGroupLabels.${type}`,
                                                                `${t(`slotTypes.${type}`, type)} ${t('slotsLabel', 'Slots')}`
                                                            )}
                                                        </span>
                                                    </div>
                                                    {timeRange && <span className="shrink-0 text-xs font-medium sm:text-sm">{timeRange}</span>}
                                                </div>
                                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
                                                    {list.map((slot, index) => (
                                                        <SlotChip
                                                            key={slot.slot_id || `${slot.date}-${slot.slots_time}-${index}`}
                                                            slot={slot}
                                                            selected={
                                                                selectedSlot?.date === slot.date
                                                                && (selectedSlot?.slots_time || selectedSlot?.time) === slot.slots_time
                                                            }
                                                            onSelect={onSelectSlot}
                                                        />
                                                    ))}
                                                </div>
                                            </section>
                                        );
                                    })}
                                </div>
                            </section>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

/* ------------------------------------------------------------------ */
/* Main component                                                     */
/* ------------------------------------------------------------------ */
const RightPanelAll = ({
    orderResetKey,
    selectedDining,
    onDiningTypeSelect,
    onDropdownToggle,
    setShowBoxes,
    cartItems: cartItemsProp,
    setCartItems: setCartItemsProp,
    selectedCustomer: selectedCustomerProp,
    setSelectedCustomer: setSelectedCustomerProp,
    selectedSlot: selectedSlotProp,
    setSelectedSlot: setSelectedSlotProp,
    customers: customersProp,
    customerSearchTerm: customerSearchTermProp,
    setCustomerSearchTerm: setCustomerSearchTermProp,
    showCustomerDropdown: showCustomerDropdownProp,
    setShowCustomerDropdown: setShowCustomerDropdownProp,
    customerDropdownRef: customerDropdownRefProp,
    diningOption: diningOptionProp,
    handleDiningOptionSelect: handleDiningOptionSelectProp,
    selectedTable: selectedTableProp,
    tables: tablesProp,
    floors: floorsProp,
    showTableSelection: showTableSelectionProp,
    setShowTableSelection: setShowTableSelectionProp,
    handleTableSelect: handleTableSelectProp,
    updateCartItemQuantity: updateCartItemQuantityProp,
    removeFromCart: removeFromCartProp,
    subTotal: subTotalProp,
    taxAmount: taxAmountProp,
    taxBreakdown: taxBreakdownProp,
    taxSetups: taxSetupsProp,
    taxMappingIssues: taxMappingIssuesProp,
    taxRate: taxRateProp,
    total: totalProp,
    handleSendToKitchen: handleSendToKitchenProp,
    isSubmitting: isSubmittingProp,
    handleCreateCustomer: handleCreateCustomerProp,
    handleUpdateCustomer: handleUpdateCustomerProp,
    onCustomerCreated: onCustomerCreatedProp,
    onCustomerUpdated: onCustomerUpdatedProp,
    currency: currencyProp,
    restaurantData: restaurantDataProp,
    taxSetup: taxSetupProp,
}) => {

    const currency = currencyProp || 'XOF';
    const { user: authUser } = useAuthStore();
    const { data: defaultRestaurantData } = useRestaurant();
    const restaurantData = restaurantDataProp || defaultRestaurantData;
    const restaurantObj = React.useMemo(() => {
        if (!restaurantData) return null;
        if (Array.isArray(restaurantData)) return restaurantData[0] || null;
        if (restaurantData?.data) {
            return Array.isArray(restaurantData.data) ? restaurantData.data[0] : restaurantData.data;
        }
        return restaurantData;
    }, [restaurantData]);

    const [showBillModal, setShowBillModal] = useState(false);
    const [invoicePreview, setInvoicePreview] = useState(null);
    const [isGeneratingInvoice, setIsGeneratingInvoice] = useState(false);
    const [isStartingPayment, setIsStartingPayment] = useState(false);
    const scrollRef = useRef(null);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [deleteItemIndex, setDeleteItemIndex] = useState(null);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [isTableDropdownOpen, setIsTableDropdownOpen] = useState(false);
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const { data: remotePaymentOptions = [], refetch: refetchPaymentOptions } = usePaymentOptions();
    const createPaymentMutation = useCreatePayment();
    const createPosOrderMutation = useCreatePosOrder();
    const sendToKitchenMutation = useSendToKitchen();
    const createCustomerMutation = useCreateCustomer();
    const updateCustomerMutation = useUpdateCustomer();
    const searchCustomersMutation = useSearchCustomersMutation();
    const { getTables } = useTables();
    const fetchTables = () => getTables.refetch();
    const { data: defaultKitchenStations = [] } = useKitchenStations();
    const { data: defaultTaxSetup = [] } = useTaxSetup();
    const { data: defaultCustomers = [] } = useCustomers();
    const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(null);
    const [paymentOptions, setPaymentOptions] = useState([]);
    const [createdOrderId, setCreatedOrderId] = useState(null);
    const createdOrderSignatureRef = useRef(null);
    const createdOrderPayloadRef = useRef(null);
    const savedOrderRef = useRef(null);
    const generatedInvoicesRef = useRef(new Map());
    const createOrderPromiseRef = useRef(null);
    const kitchenDispatchInFlightRef = useRef(false);
    const [orderTotal, setOrderTotal] = useState(0);
    const [createdOrderTotals, setCreatedOrderTotals] = useState(null);
    const [isCreatingOrder, setIsCreatingOrder] = useState(false);
    const [isPrintingPdf, setIsPrintingPdf] = useState(false);
    const [isProcessingPayment, setIsProcessingPayment] = useState(false);
    const [showReceiptModal, setShowReceiptModal] = useState(false);
    const [paymentReceipt, setPaymentReceipt] = useState(null);
    const receiptRef = useRef(null);

    /* -------------------- SLOT STATE -------------------- */
    const [localSelectedSlot, setLocalSelectedSlot] = useState(null);
    const selectedSlot = selectedSlotProp === undefined ? localSelectedSlot : selectedSlotProp;
    const setSelectedSlot = setSelectedSlotProp || setLocalSelectedSlot;
    /* ---------------------------------------------------- */

    useEffect(() => {
        if (orderResetKey === undefined) return;

        setShowBillModal(false);
        setInvoicePreview(null);
        setShowDeleteModal(false);
        setDeleteItemIndex(null);
        setIsDropdownOpen(false);
        setIsTableDropdownOpen(false);
        setShowPaymentModal(false);
        setSelectedPaymentMethod(null);
        setCreatedOrderId(null);
        createdOrderSignatureRef.current = null;
        createdOrderPayloadRef.current = null;
        savedOrderRef.current = null;
        createOrderPromiseRef.current = null;
        generatedInvoicesRef.current.clear();
        clearPosOrderRequest();
        setOrderTotal(0);
        setCreatedOrderTotals(null);
        setShowReceiptModal(false);
        setPaymentReceipt(null);
        setSelectedCustomer(null);
        setSelectedTable(null);
        setLocalSelectedSlot(null);
        setBillNote('');
        setNote('');
        setSelectedNoteItemIndex(null);
        setNoteTarget('item');
        setIsModalOpen1(false);
        setShowNewCustomerModal(false);
        setEditingCustomer(null);
    }, [orderResetKey]);

    useEffect(() => {
        if (remotePaymentOptions && remotePaymentOptions.length > 0) {
            const reversedOptions = [...remotePaymentOptions].reverse();
            setPaymentOptions(reversedOptions);
            if (!selectedPaymentMethod) {
                setSelectedPaymentMethod(reversedOptions[0].Payment_Options_id);
            }
        }
    }, [remotePaymentOptions]);

    const { t } = useTranslation(['pos', 'customer', 'common']);
    const [showNewCustomerModal, setShowNewCustomerModal] = useState(false);
    const [editingCustomer, setEditingCustomer] = useState(null);
    const [isSubmittingCustomer, setIsSubmittingCustomer] = useState(false);
    const [phoneError, setPhoneError] = useState('');
    const [newCustomerForm, setNewCustomerForm] = useState({
        phone: '',
        Name: '',
        DOB: '',
        Table_id: '',
        Notes: ''
    });

    const validatePhoneNumber = (phone) => {
        const res = helperValidatePhone(phone);
        if (!res.isValid) {
            return t(res.errorKey, res.defaultMsg);
        }
        return '';
    };

    const handlePhoneChange = (e) => {
        const val = e.target.value;
        const filtered = val.replace(/[^\d+\-\s()]/g, '');
        const sanitized = filtered.startsWith('+')
            ? '+' + filtered.slice(1).replace(/\+/g, '')
            : filtered.replace(/\+/g, '');

        setNewCustomerForm(prev => ({ ...prev, phone: sanitized }));

        if (phoneError) {
            const err = validatePhoneNumber(sanitized);
            setPhoneError(err);
        }
    };

    const handlePhoneBlur = () => {
        if (newCustomerForm.phone?.trim()) {
            const err = validatePhoneNumber(newCustomerForm.phone);
            setPhoneError(err);
        }
    };

    const cartItems = cartItemsProp;
    const setCartItems = setCartItemsProp;

    const [customers, setCustomers] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const [tables, setTables] = useState([]);
    const [selectedTable, setSelectedTable] = useState(null);
    const [kitchen, setKitchen] = useState(null);
    const taxSetups = taxSetupsProp !== undefined ? taxSetupsProp : defaultTaxSetup;
    const taxSetup = taxSetupProp !== undefined ? taxSetupProp : getPosTaxSetup(defaultTaxSetup);
    const taxBreakdown = taxBreakdownProp !== undefined
        ? taxBreakdownProp
        : calculatePosTaxBreakdown(cartItems, taxSetups, taxSetup, currency);
    const taxMappingIssues = taxMappingIssuesProp ?? getPosTaxMappingIssues(cartItems, taxSetups);
    const [loading, setLoading] = useState(false);
    const [searchingCustomers, setSearchingCustomers] = useState(false);

    const useNewProps = !!handleSendToKitchenProp;
    const getActiveDiningOption = () => {
        const selectedOption = useNewProps ? diningOptionProp : selectedDining;
        return selectedOption || getDefaultDiningOption(restaurantObj);
    };
    const getActiveCustomer = () => (useNewProps ? selectedCustomerProp : selectedCustomer);
    const getActiveTable = () => (useNewProps ? selectedTableProp : selectedTable);

    const availableTables = (useNewProps && tablesProp && tablesProp.length > 0) ? tablesProp : (tables || []);

    /* -------------------- SLOT QUERY -------------------- */
    const activeTable = useNewProps ? selectedTableProp : selectedTable;
    const activeTableId =
        activeTable?.table_id?.Table_id ||
        activeTable?.Table_id ||
        activeTable?.id;

    const {
        data: slotsResponse,
        isLoading: slotsLoading,
        isError: slotsError,
    } = useGeneratedSlots(activeTableId, {
        includeFull: true,
        staleTime: 0,
        refetchInterval: 30 * 1000,
        refetchOnWindowFocus: true
    });
    const {
        data: slotOrders = [],
        isLoading: isLoadingSlotOrders,
        isError: isSlotOrdersError
    } = useOrders({
        staleTime: 0,
        refetchInterval: 30 * 1000,
        refetchOnWindowFocus: true
    });
    const {
        data: slotReservations = [],
        isLoading: isLoadingSlotReservations,
        isError: isSlotReservationsError
    } = useReservations({
        staleTime: 0,
        refetchInterval: 30 * 1000,
        refetchOnWindowFocus: true
    });
    const isSlotAvailabilityLoading = slotsLoading || isLoadingSlotOrders || isLoadingSlotReservations;
    const isSlotAvailabilityError = slotsError || isSlotOrdersError || isSlotReservationsError;
    const slotBookings = useMemo(() => [
        ...(Array.isArray(slotOrders) ? slotOrders : []),
        ...(Array.isArray(slotReservations) ? slotReservations : [])
    ], [slotOrders, slotReservations]);
    const availableSlotOptions = useMemo(
        () => flattenAvailablePosSlots(
            slotsResponse,
            slotBookings,
            activeTableId
        ),
        [activeTableId, slotBookings, slotsResponse]
    );
    const hasConfiguredSlots = useMemo(() => {
        const generatedDays = slotsResponse?.data?.generated_slots || slotsResponse?.generated_slots;
        return Array.isArray(generatedDays) && generatedDays.some((day) => (
            Array.isArray(day?.slots) && day.slots.length > 0
        ));
    }, [slotsResponse]);

    useEffect(() => {
        if (!selectedSlot || !activeTableId || isSlotAvailabilityLoading || isSlotAvailabilityError) return;

        const selectedTime = selectedSlot.slots_time || selectedSlot.time;
        const isStillAvailable = availableSlotOptions.some((slot) => (
            slot.date === selectedSlot.date && slot.slots_time === selectedTime
        ));
        if (!isStillAvailable) setSelectedSlot(null);
    }, [
        activeTableId,
        availableSlotOptions,
        selectedSlot,
        setSelectedSlot,
        isSlotAvailabilityError,
        isSlotAvailabilityLoading
    ]);

    /* ---------------------------------------------------- */

    const handleOpenNewCustomerModal = () => {
        setEditingCustomer(null);
        setPhoneError('');
        const currentTable = useNewProps ? selectedTableProp : selectedTable;
        const currentTableId = currentTable?.table_id?.Table_id || currentTable?.Table_id || currentTable?.id || '';
        setNewCustomerForm({
            phone: '',
            Name: '',
            DOB: '',
            Table_id: currentTableId ? String(currentTableId) : '',
            Notes: ''
        });
        if (availableTables.length === 0) {
            fetchTables();
        }
        setShowNewCustomerModal(true);
    };

    const handleOpenEditCustomerModal = (customer) => {
        if (!customer) return;
        const currentTable = useNewProps ? selectedTableProp : selectedTable;
        const currentTableId = customer.Table_id || currentTable?.table_id?.Table_id || currentTable?.Table_id || currentTable?.id || '';
        setEditingCustomer(customer);
        setPhoneError('');
        setNewCustomerForm({
            phone: customer.phone || '',
            Name: customer.Name || '',
            DOB: getCustomerDateOfBirth(customer),
            Table_id: currentTableId ? String(currentTableId) : '',
            Notes: customer.Notes || ''
        });
        if (availableTables.length === 0) {
            fetchTables();
        }
        setShowNewCustomerModal(true);
    };

    const handleCreateCustomerSubmit = async (e) => {
        e.preventDefault();

        if (!newCustomerForm.phone?.trim() || !newCustomerForm.Name?.trim()) {
            toast.error(t('validation.requiredFields', 'Please fill in all required fields'));
            return;
        }

        if (!editingCustomer && newCustomerForm.DOB?.trim() && !isAtLeastAge(newCustomerForm.DOB, 18)) {
            toast.error(t('customer:validation.minimumAge', 'Customer must be at least 18 years old'));
            return;
        }

        const phoneValidationErr = validatePhoneNumber(newCustomerForm.phone);
        if (phoneValidationErr) {
            setPhoneError(phoneValidationErr);
            toast.error(phoneValidationErr);
            return;
        }

        setIsSubmittingCustomer(true);
        try {
            const isUpdating = Boolean(editingCustomer);
            const customerId = editingCustomer ? (editingCustomer.Customer_id || editingCustomer.id) : null;

            const payload = buildCustomerPayload({
                phone: newCustomerForm.phone.trim().replace(/[\s\-()]/g, ''),
                Name: newCustomerForm.Name.trim(),
                DOB: newCustomerForm.DOB,
                Table_id: newCustomerForm.Table_id ? parseInt(newCustomerForm.Table_id, 10) : undefined,
                Notes: newCustomerForm.Notes?.trim() || '',
                Customer_type_id: editingCustomer?.Customer_type_id || 1,
                Status: true
            }, { omitEmptyDOB: !isUpdating });

            let response;
            if (isUpdating && customerId) {
                const updatePayload = {
                    id: customerId,
                    Customer_id: customerId,
                    ...payload
                };
                if (handleUpdateCustomerProp) {
                    response = await handleUpdateCustomerProp(updatePayload);
                } else {
                    response = await updateCustomerMutation.mutateAsync(updatePayload);
                }
            } else {
                if (handleCreateCustomerProp) {
                    response = await handleCreateCustomerProp(payload);
                } else {
                    response = await createCustomerMutation.mutateAsync(payload);
                }
            }

            if (response && response.success !== false) {
                const successMsg = isUpdating
                    ? (response.message || t('validation.updateSuccess', 'Customer updated successfully!'))
                    : (response.message || t('validation.createSuccess', 'Customer created successfully!'));
                toast.success(successMsg);

                if (newCustomerForm.Table_id) {
                    const chosenTable = availableTables.find(tb => {
                        const tid = tb?.table_id?.Table_id || tb?.Table_id || tb?.id;
                        return String(tid) === String(newCustomerForm.Table_id);
                    });

                    if (chosenTable) {
                        if (useNewProps && handleTableSelectProp) {
                            handleTableSelectProp(chosenTable);
                        } else {
                            setSelectedTable(chosenTable);
                        }
                    }
                }

                const responseData = (response.data && typeof response.data === 'object') ? response.data : ((response.customer && typeof response.customer === 'object') ? response.customer : {});
                const updatedCust = {
                    Customer_id: customerId || responseData.Customer_id || response.id || response.Customer_id || Date.now(),
                    ...payload,
                    ...responseData
                };

                if (useNewProps) {
                    if (setSelectedCustomerProp) setSelectedCustomerProp(updatedCust);
                    if (setShowCustomerDropdownProp) setShowCustomerDropdownProp(false);
                    if (setCustomerSearchTermProp) setCustomerSearchTermProp('');
                } else {
                    setSelectedCustomer(updatedCust);
                    setSearchQuery(updatedCust.Name);
                    setCustomers(prev => {
                        const list = Array.isArray(prev) ? prev : [];
                        const index = list.findIndex(c => c.Customer_id === updatedCust.Customer_id);
                        if (index >= 0) {
                            const updated = [...list];
                            updated[index] = { ...updated[index], ...updatedCust };
                            return updated;
                        }
                        return [updatedCust, ...list];
                    });
                }

                if (isUpdating && onCustomerUpdatedProp) {
                    onCustomerUpdatedProp(updatedCust);
                } else if (onCustomerCreatedProp) {
                    onCustomerCreatedProp(updatedCust);
                }

                setShowNewCustomerModal(false);
                setEditingCustomer(null);
                setNewCustomerForm({
                    phone: '',
                    Name: '',
                    DOB: '',
                    Table_id: '',
                    Notes: ''
                });
            } else {
                toast.error(response?.message || (isUpdating ? t('validation.updateError', 'Failed to update customer') : t('validation.createError', 'Failed to create customer')));
            }
        } catch (error) {
            console.error('Error saving customer:', error);
            toast.error(error.message || t('validation.updateError', 'Failed to save customer'));
        } finally {
            setIsSubmittingCustomer(false);
        }
    };

    useDragScroll(scrollRef);

    const internalCustomerRef = useRef(null);
    const [showInternalCustomerDropdown, setShowInternalCustomerDropdown] = useState(false);

    const fetchDefaultCustomers = () => {
        if (defaultCustomers && Array.isArray(defaultCustomers)) {
            setCustomers(defaultCustomers);
        }
    };

    useEffect(() => {
        if (!useNewProps) {
            if (defaultKitchenStations.length > 0 && !kitchen) {
                setKitchen(defaultKitchenStations[0]);
            }
            if (getTables?.data && getTables.data.length > 0 && tables.length === 0) {
                const emptyTables = getTables.data.filter(
                    table => table['Table-Booking-Status_id'] === 1 || table['Table-Booking-Status_id']?.Name === 'Empty'
                );
                setTables(emptyTables.length > 0 ? emptyTables : getTables.data);
            }
            if (!searchQuery.trim() && defaultCustomers.length > 0 && customers.length === 0) {
                setCustomers(defaultCustomers);
            }

            const handleClickOutside = (e) => {
                if (internalCustomerRef.current && !internalCustomerRef.current.contains(e.target)) {
                    setShowInternalCustomerDropdown(false);
                }
            };
            document.addEventListener('mousedown', handleClickOutside);
            return () => document.removeEventListener('mousedown', handleClickOutside);
        }
    }, [useNewProps, defaultKitchenStations, getTables?.data, defaultCustomers, searchQuery, kitchen, tables.length, customers.length]);

    useEffect(() => {
        if (!useNewProps) {
            if (searchQuery.trim().length > 0) {
                searchCustomers();
            } else {
                fetchDefaultCustomers();
            }
        }
    }, [searchQuery, useNewProps, defaultCustomers]);

    const searchCustomers = async () => {
        try {
            setSearchingCustomers(true);
            const response = await searchCustomersMutation.mutateAsync(searchQuery);
            if (response?.success && Array.isArray(response.data)) {
                setCustomers(response.data);
            }
        } catch (error) {
            console.error('Error searching customers:', error);
        } finally {
            setSearchingCustomers(false);
        }
    };

    const [showSuccessModal, setShowSuccessModal] = useState(false);

    const incrementQuantity = (index) => {
        const item = cartItems[index];
        if (!item) return;
        const currentQty = item.item_Quentry || 1;
        if (useNewProps && updateCartItemQuantityProp) {
            updateCartItemQuantityProp(item.cartId ?? index, currentQty + 1);
        } else {
            const updatedCart = [...cartItems];
            updatedCart[index] = { ...updatedCart[index], item_Quentry: currentQty + 1 };
            setCartItems(updatedCart);
        }
    };

    const decrementQuantity = (index) => {
        const item = cartItems[index];
        if (!item) return;
        const currentQty = item.item_Quentry || 1;
        if (currentQty > 1) {
            if (useNewProps && updateCartItemQuantityProp) {
                updateCartItemQuantityProp(item.cartId ?? index, currentQty - 1);
            } else {
                const updatedCart = [...cartItems];
                updatedCart[index] = { ...updatedCart[index], item_Quentry: currentQty - 1 };
                setCartItems(updatedCart);
            }
        }
    };

    const calculateSubtotal = () => {
        if (useNewProps && subTotalProp !== undefined) return subTotalProp;
        return calculateCartTotals(cartItems, taxSetup?.rate, currency, taxSetup?.type, taxSetups, taxSetup).subTotal;
    };

    const calculateTax = () => {
        if (useNewProps && taxAmountProp !== undefined) return taxAmountProp;
        return calculateCartTotals(
            cartItems,
            taxSetup?.rate ?? 0,
            currency,
            taxSetup?.type,
            taxSetups,
            taxSetup
        ).taxAmount;
    };

    const calculateTotal = () => {
        if (useNewProps && totalProp !== undefined) return totalProp;
        return calculateCartTotals(cartItems, taxSetup?.rate, currency, taxSetup?.type, taxSetups, taxSetup).total;
    };
    const handleDropdownClick = () => {
        const newState = !isDropdownOpen;
        setIsDropdownOpen(newState);

        if (newState) {
            setIsTableDropdownOpen(false);
            if (useNewProps && setShowCustomerDropdownProp) {
                setShowCustomerDropdownProp(false);
            }
        }

        if (onDropdownToggle) {
            onDropdownToggle(newState);
        }

        if (!newState) {
            if (useNewProps && handleDiningOptionSelectProp) {
                handleDiningOptionSelectProp(null);
            } else if (onDiningTypeSelect) {
                onDiningTypeSelect(null);
            }
        }
    };

    const handleTableDropdownClick = () => {
        const newState = !isTableDropdownOpen;
        setIsTableDropdownOpen(newState);

        if (newState) {
            setIsDropdownOpen(false);
            if (useNewProps && setShowCustomerDropdownProp) {
                setShowCustomerDropdownProp(false);
            }
        }
    };

    const [isModalOpen1, setIsModalOpen1] = useState(false);
    const [note, setNote] = useState('');
    const [selectedNoteItemIndex, setSelectedNoteItemIndex] = useState(null);
    const [billNote, setBillNote] = useState('');
    const [noteTarget, setNoteTarget] = useState('item');

    const openModal1 = (index) => {
        setNoteTarget('item');
        setSelectedNoteItemIndex(index);
        const item = cartItems[index];
        setNote(item?.notes || '');
        setIsModalOpen1(true);
    };

    const closeModal1 = () => {
        setIsModalOpen1(false);
        setSelectedNoteItemIndex(null);
        setNoteTarget('item');
        setNote('');
    };

    const handleSave = () => {
        if (noteTarget === 'bill') {
            setBillNote(note);
            closeModal1();
            toast.success(t('noteSavedPrinting', 'Note saved, printing bill...'));
            setShowBillModal(true);
            setTimeout(() => {
                window.print();
            }, 150);
        } else if (selectedNoteItemIndex !== null && selectedNoteItemIndex >= 0 && selectedNoteItemIndex < cartItems.length) {
            const updatedCart = cartItems.map((it, idx) =>
                idx === selectedNoteItemIndex ? { ...it, notes: note } : it
            );
            if (useNewProps && setCartItemsProp) {
                setCartItemsProp(updatedCart);
            } else {
                setCartItems(updatedCart);
            }
            toast.success(t('noteUpdated', 'Note updated'));
            closeModal1();
        } else {
            closeModal1();
        }
    };

    const handleOptionClick = (type) => {
        if (normalizeDiningOption(type) !== 'Dine in') {
            if (setSelectedSlotProp) setSelectedSlotProp(null);
            if (!useNewProps) setSelectedTable(null);
        }
        if (useNewProps && handleDiningOptionSelectProp) {
            handleDiningOptionSelectProp(type);
        } else if (onDiningTypeSelect) {
            onDiningTypeSelect(type);
        }
        setIsDropdownOpen(false);
    };

    const [isModalOpen, setIsModalOpen] = useState(false);

    const handleDelete = () => {
        if (deleteItemIndex !== null) {
            if (useNewProps && removeFromCartProp) {
                removeFromCartProp(deleteItemIndex);
            } else {
                const updatedCart = cartItems.filter((_, index) => index !== deleteItemIndex);
                setCartItems(updatedCart);
                if (updatedCart.length === 0 && setShowBoxes) {
                    setShowBoxes(false);
                }
            }
        }
        setShowDeleteModal(false);
        setDeleteItemIndex(null);
    };

    const loadPaymentOptions = async () => {
        if (!remotePaymentOptions || remotePaymentOptions.length === 0) {
            await refetchPaymentOptions();
        }
    };

    const buildCurrentOrderPayload = () => {
        const customer = getActiveCustomer();
        const dining = getActiveDiningOption();
        const table = getActiveTable();
        const kitchenData = kitchen || (defaultKitchenStations.length > 0 ? defaultKitchenStations[0] : { Kitchen_id: 1 });
        return buildPosOrderPayload({
            cartItems,
            selectedCustomer: customer,
            diningOption: dining,
            selectedTable: table,
            restaurantId: undefined,
            kitchenId: kitchenData?.Kitchen_id || kitchenData?.[0]?.Kitchen_id || 1,
            taxAmount: useNewProps ? taxAmountProp : calculateTax(),
            taxBreakdown,
            slot: normalizeDiningOption(dining) === 'Dine in' && table ? selectedSlot : null,
            currency
        });
    };

    const buildCurrentOrderRequest = () => preparePosOrderRequest(buildCurrentOrderPayload());

    const ensurePosOrderCreated = async () => {
        const orderRequest = buildCurrentOrderRequest();
        const orderData = orderRequest.payload;
        const orderSignature = orderRequest.signature;
        const savedOrderId = savedOrderRef.current?.POS_Order_id
            || savedOrderRef.current?.Order_id;
        const matchesOrderAfterReservedSlotCleared = Boolean(
            savedOrderId
            && !selectedSlot
            && createdOrderPayloadRef.current?.Restaurant_slot_id
            && hasSamePosOrderExceptSlot(orderData, createdOrderPayloadRef.current)
        );

        if (
            savedOrderId
            && (
                createdOrderSignatureRef.current === orderSignature
                || matchesOrderAfterReservedSlotCleared
            )
        ) {
            return savedOrderId;
        }

        const inFlightOrder = createOrderPromiseRef.current;
        if (inFlightOrder) {
            if (inFlightOrder.signature === orderSignature) {
                return inFlightOrder.promise;
            }
            await inFlightOrder.promise;
            return ensurePosOrderCreated();
        }

        if (taxMappingIssues.length > 0) {
            toast.error(t('taxMappingError', {
                items: taxMappingIssues.join(', '),
                defaultValue: 'Tax configuration is missing or inactive for: {{items}}. Update item tax settings before creating the order.'
            }));
            return false;
        }

        setCreatedOrderId(null);
        setOrderTotal(0);
        setCreatedOrderTotals(null);
        createdOrderSignatureRef.current = null;
        createdOrderPayloadRef.current = null;
        savedOrderRef.current = null;
        setIsCreatingOrder(true);

        const createPromise = (async () => {
            try {
                const response = await createPosOrderMutation.mutateAsync(orderData);
                if (response?.success !== true) {
                    toast.error(getPosOrderErrorMessage(response, t), { autoClose: false });
                    return false;
                }

                const savedOrder = response.data;
                const posOrderId = savedOrder?.POS_Order_id || savedOrder?.Order_id;
                if (!posOrderId) {
                    throw new Error('The created order response did not include an order ID.');
                }

                const serverTotal = Number(savedOrder?.Total ?? savedOrder?.total);
                savedOrderRef.current = savedOrder;
                setCreatedOrderId(posOrderId);
                createdOrderSignatureRef.current = orderSignature;
                createdOrderPayloadRef.current = orderData;
                setOrderTotal(Number.isFinite(serverTotal) ? serverTotal : 0);
                setCreatedOrderTotals(null);
                setSelectedSlot(null);
                return posOrderId;
            } catch (error) {
                console.error('Error creating order:', error);
                toast.error(getPosOrderErrorMessage(error, t), { autoClose: false });
                return false;
            }
        })();

        const trackedPromise = createPromise.finally(() => {
            if (createOrderPromiseRef.current?.promise === trackedPromise) {
                createOrderPromiseRef.current = null;
            }
            setIsCreatingOrder(false);
        });
        createOrderPromiseRef.current = { signature: orderSignature, promise: trackedPromise };
        return trackedPromise;
    };

    const validateOrderPrerequisites = ({
        requireCustomer = false,
        requireDineInTable = false,
        requireDineInSlot = false
    } = {}) => {
        if (!cartItems || cartItems.length === 0) {
            toast.info(t('emptyCart', 'No items in cart'));
            return false;
        }
        if (requireCustomer && !getActiveCustomer()) {
            toast.warn(t('selectCustomerPrompt', 'Please select or add a customer'));
            return false;
        }
        const dining = getActiveDiningOption();
        if (!dining) {
            toast.warn(t('selectDiningOption', 'Please select a dining option'));
            return false;
        }
        const table = getActiveTable();
        if (requireDineInTable && dining === 'Dine in' && !table) {
            toast.warn(t('selectTablePrompt', 'Please select a table for Dine-in'));
            return false;
        }
        if (
            requireDineInSlot &&
            dining === 'Dine in' &&
            table &&
            !selectedSlot &&
            shouldRequireDineInSlot({
                slots: availableSlotOptions,
                loading: isSlotAvailabilityLoading,
                error: isSlotAvailabilityError
            })
        ) {
            toast.warn(
                isSlotAvailabilityError
                    ? t('slotsError', 'Unable to load slots. Please try again.')
                    : t('pleaseSelectSlot', 'Please select a time slot for Dine in')
            );
            return false;
        }
        return true;
    };

    const handlePrintBill = async () => {
        if (!validateOrderPrerequisites()) return;
        setInvoicePreview(null);
        setShowBillModal(true);
    };

    const handlePrintBillNow = async () => {
        const pdfWindow = window.open('', '_blank');
        if (!pdfWindow) {
            toast.error(t('pdfPopupBlocked', 'Allow pop-ups to open the order PDF.'));
            return;
        }

        setIsPrintingPdf(true);
        try {
            const orderId = await ensurePosOrderCreated();
            if (!orderId) {
                pdfWindow.close();
                return;
            }

            const pdfBlob = await posService.getOrderPdf(orderId);
            if (!(pdfBlob instanceof Blob) || pdfBlob.size === 0) {
                throw new Error('The order PDF response was empty or invalid.');
            }

            const pdfUrl = URL.createObjectURL(pdfBlob);
            pdfWindow.location.href = pdfUrl;
            window.setTimeout(() => URL.revokeObjectURL(pdfUrl), 60_000);
        } catch (error) {
            console.error('Failed to print POS order PDF:', error);
            pdfWindow.close();
            toast.error(error.message || t('pdfPrintError', 'Unable to open the order PDF.'));
        } finally {
            setIsPrintingPdf(false);
        }
    };

    const handleGenerateInvoice = async () => {
        if (!validateOrderPrerequisites()) return;
        setIsGeneratingInvoice(true);
        try {
            const orderId = await ensurePosOrderCreated();
            if (!orderId) return;

            const orderKey = String(orderId);
            let preview = generatedInvoicesRef.current.get(orderKey);
            if (!preview) {
                const invoiceResponse = await invoiceService.generatePosInvoice(orderId);
                if (invoiceResponse?.success === false) {
                    throw new Error(invoiceResponse.message || t('invoiceGenerationError', 'Unable to generate the invoice.'));
                }
                const orderPayload = createdOrderPayloadRef.current;
                if (!orderPayload) {
                    throw new Error(t('invoicePreviewError', 'Unable to prepare the invoice preview.'));
                }
                const invoiceOrderPayload = {
                    ...orderPayload,
                    SubTotal: createdOrderTotals?.subTotal ?? orderPayload.SubTotal,
                    Tax: createdOrderTotals?.taxAmount ?? orderPayload.Tax,
                    Discount: createdOrderTotals?.discount ?? orderPayload.Discount ?? 0,
                    discounts: createdOrderTotals?.discounts ?? orderPayload.discounts ?? [],
                    Total: createdOrderTotals?.total ?? orderPayload.Total
                };
                const table = getActiveTable();
                const tableName = table
                    ? (typeof table === 'string'
                        ? table
                        : table?.table_id?.['Table-code'] ||
                          table?.table_id?.['Table-name'] ||
                          table?.['Table-code'] ||
                          table?.['Table-name'] ||
                          table?.table_name ||
                          table?.table_number ||
                          (table?.Table_No ? `Table ${table.Table_No}` : t('noTableAssigned', 'No table assigned')))
                    : t('noTableAssigned', 'No table assigned');
                preview = buildGeneratedPosInvoicePreview({
                    invoiceResponse,
                    orderId,
                    orderPayload: invoiceOrderPayload,
                    taxBreakdown: createdOrderTotals?.taxBreakdown || taxBreakdown,
                    customer: getActiveCustomer(),
                    tableName,
                    walkInLabel: t('walkInCustomer', 'Walk-in Customer'),
                    noTableLabel: t('noTableAssigned', 'No table assigned')
                });
                generatedInvoicesRef.current.set(orderKey, preview);
            }
            setInvoicePreview(preview);
        } catch (error) {
            toast.error(error.message || t('invoiceGenerationError', 'Unable to generate the invoice.'));
        } finally {
            setIsGeneratingInvoice(false);
        }
    };

    const handleTakePayment = async () => {
        if (!validateOrderPrerequisites()) return false;
        setIsStartingPayment(true);
        try {
            await loadPaymentOptions();
            const orderCreated = await ensurePosOrderCreated();
            if (orderCreated) {
                setShowPaymentModal(true);
                return true;
            }
            return false;
        } catch (error) {
            console.error('Failed to prepare POS payment:', error);
            toast.error(error.message || t('paymentError', 'Unable to start payment.'));
            return false;
        } finally {
            setIsStartingPayment(false);
        }
    };

    const handleOrderTotalsUpdated = useCallback((totals) => {
        const total = Number(totals.total);
        if (!Number.isFinite(total)) return;

        setOrderTotal(total);
        setCreatedOrderTotals((current) => {
            const subtotal = Number(totals.subtotal);
            const taxAmount = Number(totals.tax);
            const discount = Number(totals.discount);
            return {
                ...current,
                subTotal: Number.isFinite(subtotal) ? subtotal : current?.subTotal ?? 0,
                taxAmount: Number.isFinite(taxAmount) ? taxAmount : current?.taxAmount ?? 0,
                discount: Number.isFinite(discount) ? discount : current?.discount ?? 0,
                total,
                discounts: Array.isArray(totals.discounts)
                    ? totals.discounts
                    : current?.discounts ?? [],
                appliedDiscount: totals.applied_discount ?? current?.appliedDiscount ?? null
            };
        });

        if (totals.source === 'discount-applied') {
            setInvoicePreview(null);
            if (createdOrderId) generatedInvoicesRef.current.delete(String(createdOrderId));
        }
    }, [createdOrderId]);

    const handlePosPaymentSuccess = (paymentResult) => {
        setShowPaymentModal(false);
        const customer = useNewProps ? selectedCustomerProp : selectedCustomer;
        const receiptData = {
            Order_id: createdOrderId,
            orderTotal: paymentResult.orderTotal ?? orderTotal,
            subTotal: createdOrderTotals?.subTotal ?? (useNewProps ? subTotalProp : calculateSubtotal()),
            tax: createdOrderTotals?.taxAmount ?? (useNewProps ? taxAmountProp : calculateTax()),
            discount: createdOrderTotals?.discount ?? 0,
            discounts: createdOrderTotals?.discounts ?? [],
            customerName: customer?.Name || 'Guest',
            paymentMethod: paymentResult.paymentMethod || 'Paid',
            orderId: createdOrderId,
            CreateAt: new Date().toISOString(),
            date: new Date().toISOString(),
            maskedPan: paymentResult.maskedPan,
            authCode: paymentResult.authCode,
            customerPhone: paymentResult.customerPhone,
            changeDue: paymentResult.changeDue,
            splitPayments: paymentResult.splitPayments
        };
        setPaymentReceipt(receiptData);
        setShowReceiptModal(true);
        setInvoicePreview(null);
        setCreatedOrderId(null);
        createdOrderSignatureRef.current = null;
        createdOrderPayloadRef.current = null;
        savedOrderRef.current = null;
        clearPosOrderRequest();
        setOrderTotal(0);
        setCreatedOrderTotals(null);
        setSelectedPaymentMethod(null);
    };

    const handleProcessPayment = async () => {
        if (!selectedPaymentMethod) {
            toast.error('Please select a payment method');
            return;
        }

        if (!createdOrderId) {
            toast.error('Order not created');
            return;
        }

        setIsProcessingPayment(true);
        try {
            const paymentData = {
                Payment_Options_id: selectedPaymentMethod,
                paymentStatus: 'Success',
                Order_id: createdOrderId
            };

            const response = await createPaymentMutation.mutateAsync(paymentData);

            if (response.success) {
                setShowPaymentModal(false);
                const customer = useNewProps ? selectedCustomerProp : selectedCustomer;

                const receiptData = {
                    ...response.data,
                    Order_id: response.data?.Order_id || createdOrderId,
                    orderTotal: orderTotal,
                    subTotal: createdOrderTotals?.subTotal ?? (useNewProps ? subTotalProp : calculateSubtotal()),
                    tax: createdOrderTotals?.taxAmount ?? (useNewProps ? taxAmountProp : calculateTax()),
                    customerName: customer?.Name || 'Guest',
                    paymentMethod: paymentOptions.find(opt => opt.Payment_Options_id === selectedPaymentMethod)?.PaymentOption?.[0]?.option || 'N/A'
                };

                setPaymentReceipt(receiptData);
                setShowReceiptModal(true);
                toast.success('Payment processed successfully!');

                setCreatedOrderId(null);
                createdOrderSignatureRef.current = null;
                createdOrderPayloadRef.current = null;
                savedOrderRef.current = null;
                clearPosOrderRequest();
                setOrderTotal(0);
                setCreatedOrderTotals(null);
                setSelectedPaymentMethod(null);
            } else {
                toast.error('Payment failed: ' + (response.message || 'Unknown error'));
            }
        } catch (error) {
            console.error('Error processing payment:', error);
            toast.error('Error processing payment: ' + (error.message || 'Unknown error'));
        } finally {
            setIsProcessingPayment(false);
        }
    };

    const handlePrintReceipt = () => {
        window.print();
    };

    const handleSendToKitchen = async () => {
        const dining = getActiveDiningOption();
        const customer = getActiveCustomer();
        const table = getActiveTable();
        if (!customer) {
            toast.error(t('selectCustomerPrompt', 'Please select or add a customer'));
            return;
        }
        if (!dining) {
            toast.error(t('selectDiningOption', 'Please select a dining option'));
            return;
        }
        if (dining === 'Dine in' && !table) {
            toast.error(t('selectTablePrompt', 'Please select a table for Dine-in'));
            return;
        }
        if (!kitchen) {
            toast.error('Kitchen not configured');
            return;
        }
        if (cartItems.length === 0) {
            toast.error('Cart is empty');
            return;
        }
        if (taxMappingIssues.length > 0) {
            toast.error(t('taxMappingError', {
                items: taxMappingIssues.join(', '),
                defaultValue: 'Tax configuration is missing or inactive for: {{items}}. Update item tax settings before creating the order.'
            }));
            return;
        }

        if (kitchenDispatchInFlightRef.current) return;
        kitchenDispatchInFlightRef.current = true;

        try {
            setLoading(true);
            const orderId = await ensurePosOrderCreated();
            if (!orderId) return;

            const savedOrderItems = Array.isArray(savedOrderRef.current?.items)
                && savedOrderRef.current.items.length > 0
                ? savedOrderRef.current.items
                : createdOrderPayloadRef.current?.items || [];
            const kitchenResponse = await sendToKitchenMutation.mutateAsync({
                id: orderId,
                items: savedOrderItems.map(item => ({
                    item_id: item.item_id,
                    item_note: item.item_note || item.notes || ''
                }))
            });
            if (kitchenResponse?.success === false) {
                toast.error(getPosOrderErrorMessage(kitchenResponse, t), { autoClose: false });
                return;
            }

            setShowSuccessModal(true);
            setIsModalOpen(false);
        } catch (error) {
            console.error('Error sending order to kitchen:', error);
            toast.error(getPosOrderErrorMessage(error, t), { autoClose: false });
        } finally {
            kitchenDispatchInFlightRef.current = false;
            setLoading(false);
        }
    };
    const rawCustomerList = useNewProps ? (customersProp || []) : (customers || []);
    const currentSearchTerm = (useNewProps ? customerSearchTermProp : searchQuery) || '';

    const filteredCustomerList = currentSearchTerm.trim()
        ? rawCustomerList.filter(c =>
            c.Name?.toLowerCase().includes(currentSearchTerm.trim().toLowerCase()) ||
            c.phone?.includes(currentSearchTerm.trim())
          )
        : rawCustomerList;

    const displayedCustomers = currentSearchTerm.trim()
        ? filteredCustomerList.slice(0, 10)
        : filteredCustomerList.slice(0, 5);

    const shouldShowCustomerDropdown = useNewProps
        ? Boolean(showCustomerDropdownProp)
        : Boolean(showInternalCustomerDropdown);

    const rawRestaurantName = restaurantObj?.restaurant_name
        || restaurantObj?.Name
        || restaurantObj?.store_name
        || restaurantData?.restaurant_name
        || 'TRIAXX RESTAURANT';
    const cleanRestaurantName = rawRestaurantName
        .replace(/\bbar\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
    const restaurantName = cleanRestaurantName
        ? (cleanRestaurantName.toLowerCase().includes('restaurant') ? cleanRestaurantName : `${cleanRestaurantName} RESTAURANT`)
        : 'TRIAXX RESTAURANT';
    const restaurantAddress = restaurantObj?.address
        || restaurantObj?.Location
        || restaurantObj?.location
        || '';
    const restaurantPhone = restaurantObj?.phone
        || restaurantObj?.Phone_Number
        || restaurantObj?.contact
        || '';

    const billNumber = paymentReceipt?.Order_id || createdOrderId || `BILL-${Date.now().toString().slice(-6)}`;
    const billDate = formatReceiptDate(paymentReceipt?.CreateAt || new Date().toISOString());
    const activeTableObj = useNewProps ? selectedTableProp : selectedTable;
    const effectiveDiningOption = getActiveDiningOption();
    const showTableSlotControls = normalizeDiningOption(effectiveDiningOption) === 'Dine in';
    const tableDisplay = (typeof activeTableObj === 'string' ? activeTableObj : (
        activeTableObj?.table_id?.['Table-code']
        || activeTableObj?.table_id?.['Table-name']
        || activeTableObj?.['Table-code']
        || activeTableObj?.['Table-name']
        || activeTableObj?.table_name
        || activeTableObj?.table_number
        || (activeTableObj?.Table_No ? `Table ${activeTableObj.Table_No}` : null)
    ))
        || t('noTableAssigned', 'No table assigned');
    const diningOptionDisplay = effectiveDiningOption;
    const currentCustomer = useNewProps ? selectedCustomerProp : selectedCustomer;
    const customerName = currentCustomer?.Name || t('walkInCustomer', 'Walk-in Customer');
    const customerPhone = currentCustomer?.phone || currentCustomer?.Phone_Number || '';
    const cashierName = authUser?.Name || authUser?.name || 'Staff';

    const currentSavedOrderSignature = createdOrderId
        ? JSON.stringify(buildCurrentOrderPayload())
        : null;
    const hasCurrentSavedOrder = Boolean(
        createdOrderId
        && currentSavedOrderSignature === createdOrderSignatureRef.current
    );
    const displaySubtotal = hasCurrentSavedOrder && createdOrderTotals
        ? createdOrderTotals.subTotal
        : (useNewProps ? subTotalProp : calculateSubtotal());
    const displayTaxSetup = hasCurrentSavedOrder && createdOrderTotals ? createdOrderTotals.taxSetup : taxSetup;
    const displayTaxBreakdown = hasCurrentSavedOrder && createdOrderTotals
        ? createdOrderTotals.taxBreakdown
        : taxBreakdown;
    const displayTaxRate = Number(displayTaxSetup?.rate ?? (useNewProps ? taxRateProp : 0)) || 0;
    const displayTaxAmount = hasCurrentSavedOrder && createdOrderTotals
        ? createdOrderTotals.taxAmount
        : (useNewProps ? taxAmountProp : calculateTax());
    const displayDiscount = hasCurrentSavedOrder ? createdOrderTotals?.discount ?? 0 : 0;
    const displayTotal = hasCurrentSavedOrder && createdOrderTotals
        ? createdOrderTotals.total
        : (useNewProps ? totalProp : calculateTotal());

    return (
        <>
            <div className="bg-white border border-[#D95A82] rounded-2xl shadow-sm flex flex-col min-h-[710px]">

                <div className='border-b border-gray-200 flex-shrink-0'>
                    <div className='p-4'>
                        <div className="mb-4">
                            <div className="flex items-center gap-2">
                                <div className="relative flex-1" ref={useNewProps ? customerDropdownRefProp : internalCustomerRef}>
                                    <FaSearch className="absolute right-4 top-1/2 transform -translate-y-1/2 text-gray-500 pointer-events-none" />
                                    {((useNewProps ? (selectedCustomerProp || customerSearchTermProp) : (selectedCustomer || searchQuery))) && (
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                if (useNewProps) {
                                                    if (setSelectedCustomerProp) setSelectedCustomerProp(null);
                                                    if (setCustomerSearchTermProp) setCustomerSearchTermProp('');
                                                    if (setShowCustomerDropdownProp) setShowCustomerDropdownProp(true);
                                                } else {
                                                    setSelectedCustomer(null);
                                                    setSearchQuery('');
                                                    setShowInternalCustomerDropdown(true);
                                                }
                                            }}
                                            className="absolute right-10 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-700 p-1 transition-colors"
                                            aria-label="Clear customer"
                                            title="Clear"
                                        >
                                            <IoMdClose size={18} />
                                        </button>
                                    )}
                                    <input
                                        type="text"
                                        placeholder={t('searchCustomer', 'Search Customer')}
                                        value={useNewProps ? (selectedCustomerProp ? selectedCustomerProp.Name : customerSearchTermProp || '') : (selectedCustomer ? selectedCustomer.Name : searchQuery)}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            if (useNewProps) {
                                                if (setCustomerSearchTermProp) setCustomerSearchTermProp(val);
                                                if (setShowCustomerDropdownProp) setShowCustomerDropdownProp(true);
                                                if (selectedCustomerProp && setSelectedCustomerProp) setSelectedCustomerProp(null);
                                            } else {
                                                setSearchQuery(val);
                                                setShowInternalCustomerDropdown(true);
                                                if (selectedCustomer) setSelectedCustomer(null);
                                            }
                                        }}
                                        onFocus={() => {
                                            if (useNewProps) {
                                                if (setShowCustomerDropdownProp) setShowCustomerDropdownProp(true);
                                            } else {
                                                setShowInternalCustomerDropdown(true);
                                            }
                                        }}
                                        className="w-full pl-4 pr-16 py-3 bg-gradient-to-b from-[#6A1B9A1A] to-[#D32F2F1A] border-none text-gray-900 rounded-xl text-sm font-manrope font-medium focus:outline-none focus:ring-1 focus:ring-brand-primary placeholder-gray-600"
                                    />
                                    {shouldShowCustomerDropdown && (
                                        <div className="absolute z-20 w-full mt-1.5 bg-white border border-gray-200 rounded-xl shadow-xl max-h-60 overflow-y-auto">
                                            {searchingCustomers ? (
                                                <div className="px-4 py-3 text-sm text-gray-500 text-center">
                                                    Searching...
                                                </div>
                                            ) : displayedCustomers.length > 0 ? (
                                                <>
                                                    {!currentSearchTerm && (
                                                        <div className="px-3.5 py-1.5 bg-gray-50 text-[11px] font-semibold text-gray-500 uppercase tracking-wider flex items-center justify-between border-b border-gray-100">
                                                            <span>Default Customers ({displayedCustomers.length})</span>
                                                            <span className="text-[10px] text-gray-400 font-normal lowercase">type to search</span>
                                                        </div>
                                                    )}
                                                    {displayedCustomers.map((customer) => (
                                                        <div
                                                            key={customer.Customer_id}
                                                            className="px-4 py-2.5 hover:bg-purple-50 cursor-pointer text-sm transition-colors border-b border-gray-50 last:border-b-0 flex items-center justify-between group"
                                                            onMouseDown={(e) => {
                                                                e.preventDefault();
                                                                if (useNewProps) {
                                                                    if (setSelectedCustomerProp) setSelectedCustomerProp(customer);
                                                                    if (setShowCustomerDropdownProp) setShowCustomerDropdownProp(false);
                                                                    if (setCustomerSearchTermProp) setCustomerSearchTermProp('');
                                                                } else {
                                                                    setSelectedCustomer(customer);
                                                                    setSearchQuery('');
                                                                    setShowInternalCustomerDropdown(false);
                                                                }
                                                            }}
                                                        >
                                                            <div>
                                                                <p className="font-medium text-gray-900 group-hover:text-purple-700 transition-colors">{customer.Name}</p>
                                                                <p className="text-xs text-gray-500">{customer.phone}</p>
                                                            </div>
                                                            {customer.Table_id && (
                                                                <span className="text-[11px] px-2 py-0.5 bg-purple-50 text-purple-600 rounded-full font-medium">
                                                                    Table #{customer.Table_id}
                                                                </span>
                                                            )}
                                                        </div>
                                                    ))}
                                                </>
                                            ) : (
                                                <div className="px-4 py-3 text-sm text-gray-500 text-center">
                                                    {currentSearchTerm ? 'No customers found' : 'No customers available'}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={handleOpenNewCustomerModal}
                                    className="px-6 py-3 rounded-xl text-white font-semibold text-sm bg-gradient-primary hover:opacity-90 active:scale-95 transition-all whitespace-nowrap shadow-sm"
                                >
                                    {t('add', 'Add')}
                                </button>
                            </div>
                            {(useNewProps ? selectedCustomerProp : selectedCustomer) && (
                                <div className="mt-2 p-2.5 bg-purple-50 rounded-xl text-sm border border-purple-200/60 flex items-center justify-between">
                                    <div
                                        className="cursor-pointer flex-1"
                                        onClick={() => handleOpenEditCustomerModal(useNewProps ? selectedCustomerProp : selectedCustomer)}
                                        title="Click to edit/update customer in API"
                                    >
                                        <div className="font-medium text-gray-900 flex items-center gap-2">
                                            <span>{(useNewProps ? selectedCustomerProp : selectedCustomer).Name}</span>
                                            <span className="text-[11px] font-normal px-2 py-0.5 bg-purple-100 text-purple-700 rounded-md">{t('edit', 'Edit')}</span>
                                        </div>
                                        <div className="text-gray-500 text-xs">{(useNewProps ? selectedCustomerProp : selectedCustomer).phone}</div>
                                    </div>
                                    <div className="flex items-center gap-1">
                                        <button
                                            type="button"
                                            onClick={() => handleOpenEditCustomerModal(useNewProps ? selectedCustomerProp : selectedCustomer)}
                                            className="text-gray-500 hover:text-purple-700 p-1.5 rounded-lg hover:bg-purple-100 transition-colors"
                                            aria-label={t('editCustomerNamed', { name: (useNewProps ? selectedCustomerProp : selectedCustomer).Name })}
                                            title="Edit/Update Customer"
                                        >
                                            <FaEdit size={16} />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (useNewProps && setSelectedCustomerProp) {
                                                    setSelectedCustomerProp(null);
                                                } else {
                                                    setSelectedCustomer(null);
                                                    setSearchQuery('');
                                                }
                                            }}
                                            className="text-gray-400 hover:text-red-500 p-1.5 rounded-lg hover:bg-red-50 transition-colors"
                                            aria-label={t('removeCustomerNamed', { name: (useNewProps ? selectedCustomerProp : selectedCustomer).Name })}
                                            title="Remove Customer"
                                        >
                                            <IoMdClose size={18} />
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="mb-3 relative ">
                            <Dropdown
                                options={['Dine in', 'Take away']}
                                value={effectiveDiningOption}
                                onChange={(val) => handleOptionClick(val)}
                                onOpenChange={(open) => {
                                    if (onDropdownToggle) onDropdownToggle(open);
                                    if (open && useNewProps && setShowCustomerDropdownProp) setShowCustomerDropdownProp(false);
                                }}
                                placeholder={t('orderType', 'Dining Option')}
                                ariaLabel="Select Dining Option"
                            />
                        </div>

                        {showTableSlotControls && (
                            <>
                                <div className="mb-3 relative">
                                    <PosTablePicker
                                        tables={useNewProps ? tablesProp : tables}
                                        floors={floorsProp}
                                        value={useNewProps ? selectedTableProp : selectedTable}
                                        onChange={(table) => {
                                            if (useNewProps && handleTableSelectProp) {
                                                handleTableSelectProp(table);
                                            } else {
                                                setSelectedTable(table);
                                            }

                                            const currentCust = useNewProps ? selectedCustomerProp : selectedCustomer;
                                            const newTableId = getPosTableId(table);
                                            if (currentCust && (currentCust.Customer_id || currentCust.id) && newTableId) {
                                                updateCustomerMutation.mutateAsync({
                                                    id: currentCust.Customer_id || currentCust.id,
                                                    Customer_id: currentCust.Customer_id || currentCust.id,
                                                    phone: currentCust.phone,
                                                    Name: currentCust.Name,
                                                    DOB: getCustomerDateOfBirth(currentCust) || undefined,
                                                    Table_id: parseInt(newTableId, 10),
                                                    Notes: currentCust.Notes || '',
                                                    Customer_type_id: currentCust.Customer_type_id || 1,
                                                    Status: currentCust.Status !== undefined ? currentCust.Status : true
                                                }).catch(err => console.warn('Could not sync customer table in API:', err));
                                            }
                                        }}
                                        onOpenChange={(open) => {
                                            if (open && useNewProps && setShowCustomerDropdownProp) setShowCustomerDropdownProp(false);
                                        }}
                                    />
                                </div>

                                <SlotPicker
                                    availableSlots={availableSlotOptions}
                                    hasConfiguredSlots={hasConfiguredSlots}
                                    loading={isSlotAvailabilityLoading}
                                    error={isSlotAvailabilityError}
                                    tableId={activeTableId}
                                    selectedSlot={selectedSlot}
                                    onSelectSlot={setSelectedSlot}
                                />
                            </>
                        )}
                    </div>
                </div>
                <div ref={scrollRef} className="flex-1 min-h-[160px] max-h-[360px] overflow-y-auto hide-scrollbar mt-4 px-4 pb-4">
                    {cartItems.length > 0 ? (
                        cartItems.map((item, index) => {
                            const { basePrice, variantPrice, addonPrice, totalPrice } = calculateItemPrices(item);
                            const itemName = item.itemDetails?.['item-name'] || item.itemDetails?.item_name || item.itemDetails?.Title || item.itemDetails?.Name || item.itemDetails?.name || item.item_name || item.name || 'Dish';
                            const variantName = item.selectedVariants?.map(getVariantName).filter(Boolean).join(', ')
                                || getVariantName(item.variantDetails);
                            const addonName = item.selectedAddons?.map(getAddonName).filter(Boolean).join(', ')
                                || getAddonName(item.addonDetails);

                            return (
                                <div key={index} style={{ fontFamily: 'Manrope' }} className={`${index > 0 ? 'mt-4' : ''} relative border border-[#D95A82] rounded-2xl p-4 bg-white shadow-md`}>
                                    <button
                                        type="button"
                                        aria-label={t('removeCartItemNamed', { item: itemName })}
                                        onClick={() => {
                                            setDeleteItemIndex(useNewProps ? item.cartId : index);
                                            setShowDeleteModal(true);
                                        }}
                                        className="absolute top-3 right-3 text-red-500"
                                    >
                                        <FaTrashAlt size={14} />
                                    </button>

                                    <div className="mb-2">
                                        <p className="font-bold text-[20px]">
                                            #{index + 1} {itemName}
                                        </p>

                                        <div className="mt-1 space-y-0.5">
                                            <p className="text-[14px] text-gray-700">
                                                {t('base', 'Base')}: {formatCurrency(basePrice, currency)}
                                            </p>

                                            {(variantName || item.variantDetails || item.item_Variants_id != null || variantPrice > 0) && (
                                                <p className="text-[11px] text-gray-500 pl-2">
                                                    + {t('variant', 'Variant')} ({variantName || t('variant', 'Variant')}): {formatCurrency(variantPrice, currency)}
                                                </p>
                                            )}

                                            {(addonName || item.addonDetails || item.item_Addons_id != null || addonPrice > 0) && (
                                                <p className="text-[11px] text-gray-500 pl-2">
                                                    + {t('addon', 'Addon')} ({addonName || t('addon', 'Addon')}): {formatCurrency(addonPrice, currency)}
                                                </p>
                                            )}

                                            <p className="text-[16px] font-semibold text-[#9C2C77] mt-1">
                                                {formatCurrency(basePrice + variantPrice + addonPrice, currency)} × {item.item_Quentry} = <span className="font-bold text-[18px]">{formatCurrency(totalPrice, currency)}</span>
                                            </p>
                                            {item.notes && (
                                                <div className="mt-1.5 text-xs text-amber-800 bg-amber-50 px-2 py-1 rounded border border-amber-200 flex items-center gap-1">
                                                    <span className="font-semibold">{t('notes', 'Note')}:</span>
                                                    <span className="truncate">{item.notes}</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between mt-3 flex-wrap gap-y-2">
                                        <div className="flex items-center gap-3">
                                            <button
                                                type="button"
                                                aria-label={t('decreaseItemQuantityNamed', { item: itemName })}
                                                className="bg-gradient-to-b from-purple-700 to-pink-600 text-white rounded w-7 h-7 flex items-center justify-center hover:opacity-90 transition-opacity"
                                                onClick={() => decrementQuantity(index)}
                                            >
                                                <FaMinus size={10} />
                                            </button>
                                            <span className="text-sm font-semibold">{item.item_Quentry}</span>
                                            <button
                                                type="button"
                                                aria-label={t('increaseItemQuantityNamed', { item: itemName })}
                                                className="bg-gradient-to-b from-purple-700 to-pink-600 text-white rounded w-7 h-7 flex items-center justify-center hover:opacity-90 transition-opacity"
                                                onClick={() => incrementQuantity(index)}
                                            >
                                                <FaPlus size={10} />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => openModal1(index)}
                                                className="bg-[#F2F2F2] hover:bg-gray-200 text-[#ADADAD] hover:text-gray-800 ml-6 text-xs font-medium px-3 py-1 rounded-full flex items-center gap-1 transition-colors"
                                            >
                                                <MdNotes size={14} /> {item.notes ? t('editNote', 'Edit Note') : t('addNotes', 'Add Notes')}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    ) : (
                        <div className="flex items-center justify-center h-full text-gray-500">
                            <div className="text-center">
                                <p className="text-lg">{t('emptyCart', 'Cart is empty')}</p>
                                <p className="text-sm mt-2">{t('emptyCartSubtext', 'Add items to get started')}</p>
                            </div>
                        </div>
                    )}
                </div>

                {showDeleteModal && (
                    <>
                        <div
                            className="fixed inset-0 bg-black bg-opacity-40 z-40"
                            onClick={() => setShowDeleteModal(false)}
                        ></div>
                        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
                            <div className="bg-white max-w-sm w-full p-6 rounded-xl text-center shadow-xl">
                                <h2 style={{ fontFamily: 'Manrope' }} className="text-[29px] font-semibold text-gray-800 mb-6">
                                    Delete item
                                </h2>
                                <div className="flex justify-center gap-4">
                                    <button
                                        onClick={() => setShowDeleteModal(false)}
                                        className="border border-gray-300 w-[112px] text-gray-700 px-4 py-2 rounded-md text-sm hover:bg-gray-100"
                                    >
                                        No
                                    </button>
                                    <button
                                        onClick={handleDelete}
                                        className="px-4 py-2 text-sm w-[112px] rounded-md text-white"
                                        style={{
                                            background: 'linear-gradient(180deg, #6A1B9A 0%, #D32F2F 100%)'
                                        }}
                                    >
                                        Delete
                                    </button>
                                </div>
                            </div>
                        </div>
                    </>
                )}

                <div className='border-t border-[#6A1B9A] flex-shrink-0'>
                    <div className='p-4'>
                        {cartItems.length > 0 && (
                            <div className="mb-4 space-y-2 bg-gray-50 p-3 rounded-lg">
                                <div className="flex justify-between text-sm">
                                    <span className="text-gray-600">{t('subtotal', 'Subtotal')}:</span>
                                    <span className="font-medium">{formatCurrency(displaySubtotal, currency)}</span>
                                </div>
                                {taxMappingIssues.length > 0 && (
                                    <p role="alert" className="text-xs text-red-700">
                                        {t('taxMappingError', {
                                            items: taxMappingIssues.join(', '),
                                            defaultValue: 'Tax configuration is missing or inactive for: {{items}}. Update item tax settings before creating the order.'
                                        })}
                                    </p>
                                )}
                                <TaxBreakdownDisplay
                                    breakdown={displayTaxBreakdown}
                                    amount={displayTaxAmount}
                                    rate={displayTaxRate}
                                    currency={currency}
                                    t={t}
                                />
                                {displayDiscount > 0 && (
                                    <div className="flex justify-between text-sm text-green-700">
                                        <span>{t('discount', 'Discount')}:</span>
                                        <span>-{formatCurrency(displayDiscount, currency)}</span>
                                    </div>
                                )}
                                <div className="flex justify-between text-base font-bold border-t pt-2 mt-2">
                                    <span className="text-[#6A1B9A]">{t('total', 'Total')}:</span>
                                    <span className="text-[#D32F2F]">{formatCurrency(displayTotal, currency)}</span>
                                </div>
                            </div>
                        )}

                        <div className="flex items-center justify-between gap-2 mb-3">
                            <button
                                onClick={handlePrintBill}
                                disabled={
                                    isCreatingOrder ||
                                    (useNewProps ? isSubmittingProp : false) ||
                                    cartItems.length === 0
                                }
                                className="flex items-center justify-center gap-2 text-[14px] font-manrope font-medium text-gray-900 py-2.5 border border-[#D95A82] rounded-lg w-1/2 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors">
                                {isCreatingOrder ? (
                                    <>
                                        <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                        </svg>
                                        Loading...
                                    </>
                                ) : (
                                    <>
                                        <FaPrint /> {t('printBill', 'Print bill')}
                                    </>
                                )}
                            </button>
                            {isModalOpen1 && (
                                <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 no-print print:hidden">
                                    <div className="bg-white rounded-xl shadow-lg w-[90%] sm:w-[400px] relative px-6 py-6">
                                        <button
                                            type="button"
                                            aria-label={t('closeNotesDialog')}
                                            onClick={closeModal1}
                                            className="absolute top-3 right-3 text-black text-xl"
                                        >
                                            <IoMdClose />
                                        </button>

                                        <h2 className="text-xl font-semibold text-start mb-4">{t('addNotes', 'Add Note')}</h2>
                                        <p className="text-sm text-gray-500 mb-2 text-start">
                                            (100 Characters Max)
                                        </p>

                                        <input
                                            type="text"
                                            placeholder="Enter your Notes"
                                            value={note}
                                            onChange={(e) => setNote(e.target.value)}
                                            maxLength={100}
                                            className="w-full border border-pink-300 rounded px-4 py-2 mb-4 focus:outline-none focus:ring-2 focus:ring-pink-500"
                                        />

                                        <button style={{
                                            background: 'linear-gradient(180deg, #6A1B9A 0%, #D32F2F 100%)', fontFamily: 'Poppins'
                                        }}
                                            onClick={handleSave}
                                            className="w-full bg-gradient-to-r from-[#6A1B9A] to-[#D32F2F] text-white py-2 rounded-lg text-sm font-medium"
                                        >
                                            {t('save', 'Save')}
                                        </button>
                                    </div>
                                </div>
                            )}
                            <button
                                onClick={() => {
                                    if (!validateOrderPrerequisites({
                                        requireCustomer: true,
                                        requireDineInTable: true,
                                        requireDineInSlot: true
                                    })) return;
                                    if (useNewProps && handleSendToKitchenProp) {
                                        handleSendToKitchenProp();
                                    } else {
                                        setIsModalOpen(true);
                                    }
                                }}
                                disabled={
                                    (useNewProps ? isSubmittingProp : loading) ||
                                    cartItems.length === 0
                                }
                                className="flex items-center justify-center gap-2 text-[14px] font-manrope font-medium text-gray-900 py-2.5 border border-[#D95A82] rounded-lg w-1/2 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors"
                            >
                                {useNewProps && isSubmittingProp ? (
                                    <>
                                        <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                        </svg>
                                        {t('orderSending', 'Sending...')}
                                    </>
                                ) : (
                                    <>
                                        <FaUtensils /> {t('sendToKitchen', 'Send to Kitchen')}
                                    </>
                                )}
                            </button>
                            {isModalOpen && (
                                <>
                                    <div
                                        className="fixed inset-0 bg-black bg-opacity-40 z-40"
                                        onClick={() => setIsModalOpen(false)}
                                    />
                                    <div className="fixed z-50 inset-0 flex items-center justify-center px-4">
                                        <div className="bg-white w-full max-w-lg rounded-2xl p-6 relative">
                                            <button
                                                type="button"
                                                aria-label={t('closeOrderSummary')}
                                                onClick={() => setIsModalOpen(false)}
                                                className="absolute top-4 right-4 text-2xl text-gray-700 hover:text-black"
                                            >
                                                <IoMdClose />
                                            </button>

                                            <h2 style={{ fontFamily: 'Manrope' }} className="text-[29px] font-bold mb-6 text-gray-900">Order Summary</h2>

                                            <div className="space-y-4 max-h-[50vh] overflow-y-auto pr-1 mb-4">
                                                {cartItems.map((item, index) => {
                                                    const { totalPrice, quantity } = calculateItemPrices(item);
                                                    const addonNames = item.selectedAddons?.map(getAddonName).filter(Boolean).join(', ')
                                                        || getAddonName(item.addonDetails);
                                                    const variantNames = item.selectedVariants?.map(getVariantName).filter(Boolean).join(', ')
                                                        || getVariantName(item.variantDetails);

                                                    return (
                                                        <div key={index} className="border-b border-gray-200 pb-3">
                                                            <p className="text-gray-800 text-sm font-medium">
                                                                {(item.itemDetails?.['item-name'] || item.itemDetails?.item_name || item.itemDetails?.Title || item.itemDetails?.Name || item.itemDetails?.name || item.item_name || item.name || 'Dish')} x{quantity}
                                                            </p>                                                             <p className="text-xs text-gray-500">
                                                                {formatCurrency(totalPrice, currency)}
                                                            </p>
                                                            {addonNames && (
                                                                <p className="text-xs text-gray-500">
                                                                    Addons: {addonNames}
                                                                </p>
                                                            )}
                                                            {variantNames && (
                                                                <p className="text-xs text-gray-500">
                                                                    Variants: {variantNames}
                                                                </p>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>

                                            <div className="border-t pt-4 mb-4">
                                                <div className="flex justify-between text-sm mb-2">
                                                    <span>{t('subtotal', 'Subtotal')}:</span>
                                                    <span>{formatCurrency(displaySubtotal, currency)}</span>
                                                </div>
                                                <TaxBreakdownDisplay
                                                    breakdown={displayTaxBreakdown}
                                                    amount={displayTaxAmount}
                                                    rate={displayTaxRate}
                                                    currency={currency}
                                                    t={t}
                                                />
                                                {displayDiscount > 0 && (
                                                    <div className="flex justify-between text-sm text-green-700">
                                                        <span>{t('discount', 'Discount')}:</span>
                                                        <span>-{formatCurrency(displayDiscount, currency)}</span>
                                                    </div>
                                                )}
                                                <div className="flex justify-between text-lg font-bold">
                                                    <span>{t('total', 'Total')}:</span>
                                                    <span>{formatCurrency(displayTotal, currency)}</span>
                                                </div>
                                            </div>

                                            <button
                                                onClick={handleSendToKitchen}
                                                disabled={loading}
                                                className="mt-4 w-full py-2 rounded-md text-white font-medium disabled:opacity-50"
                                                style={{
                                                    background: 'linear-gradient(180deg, #6A1B9A 0%, #D32F2F 100%)',
                                                    fontFamily: 'Poppins'
                                                }}
                                            >
                                                {loading ? t('orderSending', 'Sending...') : t('sendToKitchen', 'Send to Kitchen')}
                                            </button>
                                        </div>
                                    </div>
                                </>
                            )}
                            {showSuccessModal && (
                                <>
                                    <div
                                        className="fixed inset-0 bg-black bg-opacity-40 z-40"
                                        onClick={() => setShowSuccessModal(false)}
                                    />
                                    <div style={{ fontFamily: 'Poppins' }} className="fixed z-50 inset-0 flex items-center justify-center px-4">
                                        <div className="bg-white max-w-md w-full p-6 rounded-2xl text-center shadow-lg">
                                            <div className="flex justify-center mb-4">
                                                <IoCheckmarkCircle className="text-green-500 text-6xl" />
                                            </div>
                                            <h3 className="text-[24px] font-semibold text-green-600 mb-2">
                                                Order Sent to Kitchen
                                            </h3>
                                            <p className="text-[16px] text-gray-600 mb-6">
                                                Your Dish has been created and will be updated in the menu
                                                in couple of minutes
                                            </p>
                                            <button
                                                className="bg-green-500 text-white px-8 py-3 mt-4 rounded-md hover:bg-green-600"
                                                onClick={() => {
                                                    setShowSuccessModal(false);
                                                    setShowBoxes(false);
                                                    setCartItems([]);
                                                    setSelectedCustomer(null);
                                                    setSelectedTable(null);
                                                    setSearchQuery('');
                                                    setSelectedSlot(null);
                                                    onDiningTypeSelect(null);
                                                    setCreatedOrderId(null);
                                                    createdOrderSignatureRef.current = null;
                                                    createdOrderPayloadRef.current = null;
                                                    savedOrderRef.current = null;
                                                    clearPosOrderRequest();
                                                    setOrderTotal(0);
                                                    setCreatedOrderTotals(null);
                                                }}
                                            >
                                                Continue
                                            </button>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                        <button
                            onClick={handleGenerateInvoice}
                            disabled={
                                isCreatingOrder ||
                                isGeneratingInvoice ||
                                (useNewProps ? isSubmittingProp : false) ||
                                cartItems.length === 0
                            }
                            className="w-full text-white bg-gradient-to-b from-brand-primary to-brand-secondary py-3 rounded-lg text-[15px] font-manrope font-bold flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
                        >
                            {isCreatingOrder ? (
                                <>
                                    <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                    </svg>
                                    {t('creatingOrder', 'Creating order...')}
                                </>
                            ) : (
                                <>
                                    <img src={bill} alt="bill" /> {isGeneratingInvoice
                                        ? t('generatingInvoice', 'Generating invoice...')
                                        : t('generateInvoice', 'Generate invoice')}
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>

            <PosCheckoutModal
                isOpen={showPaymentModal}
                onClose={() => setShowPaymentModal(false)}
                orderId={createdOrderId}
                orderTotal={orderTotal}
                currency={currency}
                customer={useNewProps ? selectedCustomerProp : selectedCustomer}
                tableName={tableDisplay}
                paymentOptions={paymentOptions}
                onPaymentSuccess={handlePosPaymentSuccess}
                onOrderTotalsUpdated={handleOrderTotalsUpdated}
            />

            {invoicePreview && (
                <InvoiceViewModal
                    isOpen
                    onClose={() => setInvoicePreview(null)}
                    invoice={invoicePreview}
                    currency={currency}
                    restaurantData={restaurantObj}
                    onPrint={() => window.print()}
                    onTakePayment={async () => {
                        const paymentReady = await handleTakePayment();
                        if (paymentReady) setInvoicePreview(null);
                    }}
                    isTakingPayment={isStartingPayment || isCreatingOrder}
                />
            )}

            {showReceiptModal && paymentReceipt && (
                <>
                    <div
                        className="fixed inset-0 bg-black bg-opacity-50 z-40"
                        onClick={() => setShowReceiptModal(false)}
                    />

                    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
                        <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden max-h-[80vh] overflow-y-auto">
                            <div ref={receiptRef} className="p-4 print:p-8">
                                <div className="text-center mb-3">
                                    <h1 className="text-2xl font-bold mb-2">Order Receipt</h1>
                                    <div className="bg-gradient-to-r from-pink-100 to-pink-200 py-1.5 px-3 rounded-lg">
                                        <p className="text-xs text-gray-600">Order Number</p>
                                        <p className="text-xl font-bold text-gray-800">#{paymentReceipt.Order_id || 'N/A'}</p>
                                    </div>
                                </div>

                                <div className="flex flex-col items-center mb-3">
                                    <div className="relative">
                                        <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center">
                                            <div className="w-16 h-16 rounded-full bg-green-200 flex items-center justify-center">
                                                <svg className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                                </svg>
                                            </div>
                                        </div>
                                    </div>
                                    <h2 className="text-xl font-bold mt-3 mb-1">Payment Success!</h2>
                                    <p className="text-gray-500 text-sm text-center">Your payment has been successfully done.</p>
                                </div>

                                <div className="text-center mb-3 py-3 bg-gray-50 rounded-lg">
                                    <p className="text-gray-600 text-xs mb-1">Total Payment</p>
                                    <p className="text-2xl font-bold text-gray-800">{formatCurrency(paymentReceipt.orderTotal, currency)}</p>
                                </div>

                                <div className="grid grid-cols-2 gap-3 mb-3">
                                    <div className="bg-gray-50 p-2.5 rounded-lg">
                                        <p className="text-xs text-gray-500 mb-1">Order Number</p>
                                        <p className="font-semibold text-xs">{paymentReceipt.Order_id || 'N/A'}</p>
                                    </div>
                                    <div className="bg-gray-50 p-2.5 rounded-lg">
                                        <p className="text-xs text-gray-500 mb-1">Date & Time</p>
                                        <p className="font-semibold text-xs">{formatReceiptDate(paymentReceipt.CreateAt || paymentReceipt.date)}</p>
                                    </div>
                                    <div className="bg-gray-50 p-2.5 rounded-lg">
                                        <p className="text-xs text-gray-500 mb-1">Payment Type</p>
                                        <p className="font-semibold text-xs">{paymentReceipt.paymentMethod}</p>
                                    </div>
                                    <div className="bg-gray-50 p-2.5 rounded-lg">
                                        <p className="text-xs text-gray-500 mb-1">Customer Name</p>
                                        <p className="font-semibold text-xs">{paymentReceipt.customerName}</p>
                                    </div>
                                    <div className="bg-gray-50 p-2.5 rounded-lg">
                                        <p className="text-xs text-gray-500 mb-1">Transaction ID</p>
                                        <p className="font-semibold text-xs">{paymentReceipt.Trangection_id?.transagtion_id || paymentReceipt.Payment_id || 'N/A'}</p>
                                    </div>
                                    <div className="bg-gray-50 p-2.5 rounded-lg">
                                        <p className="text-xs text-gray-500 mb-1">Reference Number</p>
                                        <p className="font-semibold text-xs">{paymentReceipt.Trangection_id?.reference_number || 'N/A'}</p>
                                    </div>
                                    <div className="bg-gray-50 p-2.5 rounded-lg">
                                        <p className="text-xs text-gray-500 mb-1">SubTotal</p>
                                        <p className="font-semibold text-xs">{formatCurrency(paymentReceipt.subTotal, currency)}</p>
                                    </div>
                                    <div className="bg-gray-50 p-2.5 rounded-lg">
                                        <p className="text-xs text-gray-500 mb-1">Tax</p>
                                        <p className="font-semibold text-xs">{formatCurrency(paymentReceipt.tax, currency)}</p>
                                    </div>
                                    {paymentReceipt.discount > 0 && (
                                        <div className="bg-green-50 p-2.5 rounded-lg">
                                            <p className="text-xs text-gray-500 mb-1">{t('discount', 'Discount')}</p>
                                            <p className="font-semibold text-xs">-{formatCurrency(paymentReceipt.discount, currency)}</p>
                                        </div>
                                    )}
                                </div>

                                {paymentReceipt.discounts?.length > 0 && (
                                    <div className="mb-3 rounded-lg bg-green-50 p-3">
                                        <p className="mb-2 text-xs font-semibold text-gray-700">
                                            {t('discount', 'Discount')}
                                        </p>
                                        <div className="space-y-1">
                                            {paymentReceipt.discounts.map((discount, index) => {
                                                const label = discount.coupon_code
                                                    || discount.reason
                                                    || discount.type
                                                    || t('checkoutModal.appliedDiscount', 'Applied discount');
                                                const basisAmount = discount.basis_amount ?? discount.basisAmount;
                                                return (
                                                    <div key={`${label}-${index}`} className="flex justify-between gap-3 text-xs">
                                                        <span className="min-w-0 truncate">
                                                            {label}
                                                            {basisAmount !== undefined && (
                                                                <span className="block text-gray-500">
                                                                    {t('checkoutModal.discountBasis', 'Basis')}: {formatCurrency(basisAmount, currency)}
                                                                </span>
                                                            )}
                                                        </span>
                                                        <span>-{formatCurrency(
                                                            discount.amount
                                                                ?? discount.discount_amount
                                                                ?? discount.computed_amount
                                                                ?? 0,
                                                            currency
                                                        )}</span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}

                                {paymentReceipt.splitPayments?.length > 0 && (
                                    <div className="mb-3 rounded-lg bg-amber-50 p-3">
                                        <p className="mb-2 text-xs font-semibold text-gray-700">
                                            {t('checkoutModal.splitAllocation', 'Split allocation')}
                                        </p>
                                        <div className="space-y-1">
                                            {paymentReceipt.splitPayments.map((payment, index) => (
                                                <div key={`${payment.payer}-${index}`} className="flex justify-between gap-3 text-xs">
                                                    <span className="truncate">
                                                        {payment.payer} · {payment.payment_method_label || payment.payment_method || ''} · {payment.payment_status_label || payment.payment_status || ''}
                                                        {(payment.receipt_reference || payment.receipt_ref) && (
                                                            <span className="block text-gray-500">
                                                                {t('checkoutModal.receiptReference', 'Receipt')}: {payment.receipt_reference || payment.receipt_ref}
                                                            </span>
                                                        )}
                                                    </span>
                                                    <span className="shrink-0 font-semibold">{formatCurrency(payment.amount, currency)}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                <div className="border-t-2 border-dashed border-gray-300 my-3"></div>

                                <button
                                    onClick={handlePrintReceipt}
                                    className="w-full py-2.5 bg-white border-2 border-gray-300 rounded-lg font-semibold text-sm text-gray-700 hover:bg-gray-50 transition-colors flex items-center justify-center gap-2 mb-2"
                                >
                                    <FaPrint className="text-lg" />
                                    Print Receipt
                                </button>

                                <button
                                    onClick={() => {
                                        setShowReceiptModal(false);
                                        setPaymentReceipt(null);
                                        setSelectedSlot(null);
                                        if (useNewProps) {
                                            if (setCartItemsProp) setCartItemsProp([]);
                                            if (setSelectedCustomerProp) setSelectedCustomerProp(null);
                                            if (handleDiningOptionSelectProp) handleDiningOptionSelectProp(null);
                                            if (setShowBoxes) setShowBoxes(false);
                                        } else {
                                            setCartItems([]);
                                            setSelectedCustomer(null);
                                            setSelectedTable(null);
                                            setSearchQuery('');
                                            if (onDiningTypeSelect) onDiningTypeSelect(null);
                                            if (setShowBoxes) setShowBoxes(false);
                                        }
                                    }}
                                    className="w-full py-2.5 bg-gradient-to-r from-purple-600 to-red-600 text-white rounded-lg font-semibold text-sm hover:from-purple-700 hover:to-red-700 transition-colors"
                                >
                                    Start New Order
                                </button>
                            </div>
                        </div>
                    </div>
                </>
            )}

            {showNewCustomerModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl p-6 sm:p-7 w-full max-w-[460px] relative shadow-2xl max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between mb-5">
                            <h2 className="text-xl sm:text-2xl font-bold font-manrope text-black">
                                {editingCustomer ? t('form.updateTitle', 'Update Customer') : t('form.newTitle', 'New Customer')}
                            </h2>
                            <button
                                type="button"
                                onClick={() => {
                                    setShowNewCustomerModal(false);
                                    setEditingCustomer(null);
                                }}
                                className="text-gray-600 hover:text-black transition-colors p-1"
                                aria-label={t('closeCustomerDialog')}
                            >
                                <IoMdClose size={24} />
                            </button>
                        </div>

                        <form onSubmit={handleCreateCustomerSubmit} className="space-y-4">
                            <div>
                                <div className="flex justify-between items-center mb-1.5">
                                    <label className="block text-sm font-semibold text-gray-900">
                                        {t('form.phone', 'Phone*')}
                                    </label>
                                    <span className="text-[11px] text-gray-400 font-normal">
                                        (8-15 digits)
                                    </span>
                                </div>
                                <input
                                    type="tel"
                                    required
                                    value={newCustomerForm.phone}
                                    onChange={handlePhoneChange}
                                    onBlur={handlePhoneBlur}
                                    placeholder={t('form.placeholders.phone', 'Enter Phone number here......')}
                                    className={`w-full border ${
                                        phoneError
                                            ? 'border-red-500 focus:border-red-600 bg-red-50/20'
                                            : 'border-[#B388FF] focus:border-[#7C3AED]'
                                    } focus:outline-none rounded-xl px-4 py-3 text-sm text-gray-800 placeholder-gray-400 bg-white transition-colors`}
                                />
                                {phoneError && (
                                    <p className="text-xs text-red-500 mt-1.5 flex items-center gap-1 font-medium">
                                        <span>⚠️</span>
                                        <span>{phoneError}</span>
                                    </p>
                                )}
                            </div>

                            <div>
                                <label className="block text-sm font-semibold text-gray-900 mb-1.5">
                                    {t('form.name', 'Name*')}
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={newCustomerForm.Name}
                                    onChange={(e) => setNewCustomerForm(prev => ({ ...prev, Name: e.target.value }))}
                                    placeholder={t('form.placeholders.name', 'Enter Name here......')}
                                    className="w-full border border-[#B388FF] focus:border-[#7C3AED] focus:outline-none rounded-xl px-4 py-3 text-sm text-gray-800 placeholder-gray-400 bg-white transition-colors"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                                <div>
                                    <label className="block text-sm font-semibold text-gray-900 mb-1.5">
                                        {t('customer:form.dobOptional')}
                                    </label>
                                    <input
                                        type="date"
                                        value={newCustomerForm.DOB}
                                        onChange={(e) => setNewCustomerForm(prev => ({ ...prev, DOB: e.target.value }))}
                                        max={!editingCustomer ? getLatestDateOfBirth(18) : undefined}
                                        className="bg-gradient-light w-full border border-[#B388FF] focus:border-[#7C3AED] focus:outline-none rounded-xl px-3 py-2.5 text-sm text-gray-700 transition-colors"
                                    />
                                    {!editingCustomer && (
                                        <p className="mt-1 text-xs text-gray-500">
                                            {t('customer:form.minimumAge', 'Customer must be at least 18 years old')}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold text-gray-900 mb-1.5">
                                        {t('form.table', 'Table*')}
                                    </label>
                                    <div className="relative">
                                        <select
                                            required={availableTables.length > 0}
                                            value={newCustomerForm.Table_id}
                                            onChange={(e) => setNewCustomerForm(prev => ({ ...prev, Table_id: e.target.value }))}
                                            className="bg-gradient-light w-full border border-[#B388FF] focus:border-[#7C3AED] focus:outline-none rounded-xl px-3 py-2.5 text-sm text-gray-700 appearance-none pr-8 cursor-pointer transition-colors"
                                        >
                                            <option value="">{t('form.options.select', 'Select')}</option>
                                            {availableTables.map((tableItem, idx) => {
                                                const tableId = tableItem?.table_id?.Table_id || tableItem?.Table_id || tableItem?.id || idx;
                                                let label = '';
                                                if (tableItem.table_id && typeof tableItem.table_id === 'object') {
                                                    const code = tableItem.table_id['Table-code'] || tableItem.table_id['Table-name'] || `Table ${tableId}`;
                                                    const floor = tableItem.floor_id?.Floor_Name;
                                                    label = floor ? `${code} - ${floor}` : code;
                                                } else {
                                                    label = tableItem['Table-code'] || tableItem['Table-name'] || tableItem.Title || `Table ${tableId}`;
                                                }
                                                return (
                                                    <option key={tableId} value={tableId}>
                                                        {label}
                                                    </option>
                                                );
                                            })}
                                        </select>
                                        <MdKeyboardArrowDown className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-600 text-xl" />
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-semibold text-gray-900 mb-1.5">
                                    {t('form.notes', 'Notes')}
                                </label>
                                <input
                                    type="text"
                                    value={newCustomerForm.Notes}
                                    onChange={(e) => setNewCustomerForm(prev => ({ ...prev, Notes: e.target.value }))}
                                    placeholder={t('form.placeholders.notes', 'Enter Notes Here......')}
                                    className="w-full border border-[#B388FF] focus:border-[#7C3AED] focus:outline-none rounded-xl px-4 py-3 text-sm text-gray-800 placeholder-gray-400 bg-white transition-colors"
                                />
                            </div>

                            <div className="flex justify-center pt-3 pb-1">
                                <button
                                    type="submit"
                                    disabled={isSubmittingCustomer}
                                    className="w-56 py-3 rounded-xl text-white font-semibold text-base bg-gradient-primary hover:opacity-95 active:scale-95 transition-all shadow-md disabled:opacity-50 flex items-center justify-center"
                                >
                                    {isSubmittingCustomer
                                        ? (editingCustomer ? t('form.updating', 'Updating...') : t('form.creating', 'Saving...'))
                                        : (editingCustomer ? (t('form.update', 'Update') || t('form.save', 'Save')) : t('form.save', 'Save'))}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {showBillModal && (
                <>
                    <div
                        className="fixed inset-0 bg-black/50 z-40 no-print"
                        onClick={() => setShowBillModal(false)}
                    />

                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print overflow-y-auto">
                        <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden my-6 border border-gray-100 flex flex-col max-h-[90vh]">
                            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50/70">
                                <div className="flex items-center gap-2">
                                    <FaPrint className="text-brand-accent text-lg" />
                                    <h2 className="text-lg font-bold text-gray-900">{t('billReceiptPreview', 'Bill / Guest Check')}</h2>
                                </div>
                                <button
                                    onClick={() => setShowBillModal(false)}
                                    className="p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                                    aria-label={t('closeBillPreview')}
                                >
                                    <IoMdClose className="text-xl" />
                                </button>
                            </div>

                            <div className="p-6 overflow-y-auto hide-scrollbar space-y-4">
                                <div className="bg-white rounded-xl border border-gray-200 shadow-xs p-4 font-mono text-xs">
                                    <div className="text-center pb-3 border-b border-dashed border-gray-300">
                                        <h3 className="font-bold text-base uppercase text-gray-900">{restaurantName}</h3>
                                        {restaurantAddress && <p className="text-[11px] text-gray-500 mt-0.5">{restaurantAddress}</p>}
                                        {restaurantPhone && <p className="text-[11px] text-gray-500">Tel: {restaurantPhone}</p>}
                                        <div className="inline-block mt-2 px-3 py-0.5 bg-gray-100 rounded text-[10px] font-bold uppercase tracking-wider text-gray-700">
                                            {t('billTitle', 'BILL / GUEST CHECK')}
                                        </div>
                                    </div>

                                    <div className="py-2.5 border-b border-dashed border-gray-300 space-y-1 text-[11px]">
                                        <div className="flex justify-between">
                                            <span className="text-gray-500">{t('orderNumber', 'Order #')}:</span>
                                            <span className="font-bold text-gray-800">#{billNumber}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-500">{t('dateTime', 'Date & Time')}:</span>
                                            <span>{billDate}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-500">{t('typeTable', 'Type / Table')}:</span>
                                            <span className="font-semibold">{diningOptionDisplay} - {tableDisplay}</span>
                                        </div>
                                        {selectedSlot && (
                                            <div className="flex justify-between">
                                                <span className="text-gray-500">{t('slot', 'Slot')}:</span>
                                                <span className="font-semibold">
                                                    {t(`slotTypes.${selectedSlot.slot_type}`, selectedSlot.slot_type)} · {selectedSlot.time}
                                                </span>
                                            </div>
                                        )}
                                        <div className="flex justify-between">
                                            <span className="text-gray-500">{t('customer', 'Customer')}:</span>
                                            <span className="font-medium truncate max-w-[200px]">{customerName} {customerPhone ? `(${customerPhone})` : ''}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-500">{t('server', 'Server')}:</span>
                                            <span>{cashierName}</span>
                                        </div>
                                    </div>

                                    <div className="py-2.5 border-b border-dashed border-gray-300">
                                        <div className="grid grid-cols-12 text-[10px] font-bold text-gray-500 pb-1 border-b border-dotted border-gray-200 uppercase">
                                            <span className="col-span-6">{t('item', 'Item')}</span>
                                            <span className="col-span-2 text-center">{t('qty', 'Qty')}</span>
                                            <span className="col-span-4 text-right">{t('amount', 'Amount')}</span>
                                        </div>

                                        <div className="divide-y divide-dotted divide-gray-100 pt-1">
                                            {cartItems.map((item, idx) => {
                                                const { totalPrice, quantity } = calculateItemPrices(item);
                                                const itemName = item.itemDetails?.['item-name'] || item.itemDetails?.Title || item.itemDetails?.Name || item.itemDetails?.name || item.name || item.Item_name || `Item ${idx + 1}`;
                                                const variantText = item.selectedVariants?.map(getVariantName).filter(Boolean).join(', ') || getVariantName(item.variantDetails);
                                                const addonText = item.selectedAddons?.map(getAddonName).filter(Boolean).join(', ') || getAddonName(item.addonDetails);

                                                return (
                                                    <div key={idx} className="py-1 text-[11px]">
                                                        <div className="grid grid-cols-12">
                                                            <span className="col-span-6 font-medium text-gray-800 truncate pr-1">{itemName}</span>
                                                            <span className="col-span-2 text-center text-gray-600">{quantity}</span>
                                                            <span className="col-span-4 text-right font-semibold text-gray-900">{formatCurrency(totalPrice, currency)}</span>
                                                        </div>
                                                        {(variantText || addonText) && (
                                                            <div className="text-[10px] text-gray-400 pl-1">
                                                                {variantText && <span>• {variantText} </span>}
                                                                {addonText && <span>(+{addonText})</span>}
                                                            </div>
                                                        )}
                                                        {item.notes && (
                                                            <div className="text-[10px] text-amber-600 italic pl-1">
                                                                * {item.notes}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <div className="py-2.5 border-b border-dashed border-gray-300 space-y-1 text-[11px]">
                                        <div className="flex justify-between text-gray-600">
                                            <span>{t('subtotal', 'Subtotal')}:</span>
                                            <span className="font-medium text-gray-900">{formatCurrency(displaySubtotal, currency)}</span>
                                        </div>
                                        <TaxBreakdownDisplay
                                            breakdown={displayTaxBreakdown}
                                            amount={displayTaxAmount}
                                            rate={displayTaxRate}
                                            currency={currency}
                                            t={t}
                                        />
                                        {displayDiscount > 0 && (
                                            <div className="flex justify-between text-gray-700">
                                                <span>{t('discount', 'Discount')}:</span>
                                                <span>-{formatCurrency(displayDiscount, currency)}</span>
                                            </div>
                                        )}
                                        <div className="flex justify-between text-sm font-bold text-gray-900 pt-1.5 border-t border-dotted border-gray-200">
                                            <span>{t('total', 'TOTAL')}:</span>
                                            <span className="text-[#D32F2F]">{formatCurrency(displayTotal, currency)}</span>
                                        </div>
                                    </div>

                                    <div className="text-center pt-2.5 text-[10px] text-gray-400">
                                        <p className="font-semibold text-gray-600 mb-0.5">{t('thankYouVisit', 'Thank you for dining with us!')}</p>
                                        <p>{t('pleaseComeAgain', 'Please come again')}</p>
                                    </div>
                                </div>
                            </div>

                            <div className="p-4 border-t border-gray-100 flex gap-3 bg-gray-50/70">
                                <button
                                    onClick={handlePrintBillNow}
                                    disabled={isPrintingPdf || isCreatingOrder}
                                    aria-busy={isPrintingPdf || isCreatingOrder}
                                    className="flex-1 py-3 bg-gradient-to-r from-[#6A1B9A] to-[#D32F2F] text-white rounded-xl font-semibold text-sm hover:opacity-90 active:scale-95 transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-wait"
                                >
                                    {isPrintingPdf || isCreatingOrder ? (
                                        t('generatingOrderPdf', 'Generating PDF...')
                                    ) : (
                                        <>
                                            <FaPrint className="text-base" />
                                            {t('printBill', 'Print bill')}
                                        </>
                                    )}
                                </button>
                                <button
                                    onClick={() => setShowBillModal(false)}
                                    className="px-5 py-3 border border-gray-300 text-gray-700 rounded-xl font-semibold text-sm hover:bg-gray-100 transition-colors"
                                >
                                    {t('close', 'Close')}
                                </button>
                            </div>
                        </div>
                    </div>
                </>
            )}

            <div id="printable-pos-bill" className="hidden font-mono text-black bg-white p-4">
                <div className="text-center pb-2 border-b border-dashed border-gray-400">
                    <h2 className="text-lg font-bold uppercase tracking-wider">{restaurantName}</h2>
                    {restaurantAddress && <p className="text-xs text-gray-700">{restaurantAddress}</p>}
                    {restaurantPhone && <p className="text-xs text-gray-700">Tel: {restaurantPhone}</p>}
                    <div className="mt-1.5 pt-1.5 border-t border-dotted border-gray-300">
                        <span className="text-sm font-extrabold uppercase tracking-widest">
                            {paymentReceipt ? t('receiptTitle', 'ORDER RECEIPT') : t('billTitle', 'BILL / GUEST CHECK')}
                        </span>
                    </div>
                </div>

                <div className="py-2 border-b border-dashed border-gray-400 text-xs space-y-1">
                    <div className="flex justify-between">
                        <span className="text-gray-600">{t('orderNumber', 'Order #')}:</span>
                        <span className="font-bold">#{billNumber}</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-gray-600">{t('dateTime', 'Date & Time')}:</span>
                        <span>{billDate}</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-gray-600">{t('typeTable', 'Type / Table')}:</span>
                        <span className="font-semibold">{diningOptionDisplay} - {tableDisplay}</span>
                    </div>
                    {selectedSlot && (
                        <div className="flex justify-between">
                            <span className="text-gray-600">{t('slot', 'Slot')}:</span>
                            <span className="font-semibold">
                                {t(`slotTypes.${selectedSlot.slot_type}`, selectedSlot.slot_type)} · {selectedSlot.time}
                            </span>
                        </div>
                    )}
                    <div className="flex justify-between">
                        <span className="text-gray-600">{t('customer', 'Customer')}:</span>
                        <span className="font-medium">{customerName} {customerPhone ? `(${customerPhone})` : ''}</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-gray-600">{t('server', 'Server / Cashier')}:</span>
                        <span>{cashierName}</span>
                    </div>
                </div>

                <div className="py-2 border-b border-dashed border-gray-400">
                    <div className="grid grid-cols-12 text-[11px] font-bold text-gray-700 pb-1 border-b border-dotted border-gray-300 uppercase">
                        <span className="col-span-6">{t('item', 'Item')}</span>
                        <span className="col-span-2 text-center">{t('qty', 'Qty')}</span>
                        <span className="col-span-4 text-right">{t('amount', 'Amount')}</span>
                    </div>

                    <div className="divide-y divide-dotted divide-gray-200">
                        {cartItems.map((item, idx) => {
                            const { totalPrice, quantity } = calculateItemPrices(item);
                            const itemName = item.itemDetails?.['item-name'] || item.itemDetails?.Title || item.itemDetails?.Name || item.itemDetails?.name || item.name || item.Item_name || `Item ${idx + 1}`;
                            const variantText = item.selectedVariants?.map(getVariantName).filter(Boolean).join(', ') || getVariantName(item.variantDetails);
                            const addonText = item.selectedAddons?.map(getAddonName).filter(Boolean).join(', ') || getAddonName(item.addonDetails);

                            return (
                                <div key={idx} className="py-1 text-xs">
                                    <div className="grid grid-cols-12">
                                        <span className="col-span-6 font-semibold break-words pr-1">{itemName}</span>
                                        <span className="col-span-2 text-center">{quantity}</span>
                                        <span className="col-span-4 text-right font-semibold">{formatCurrency(totalPrice, currency)}</span>
                                    </div>
                                    {(variantText || addonText) && (
                                        <div className="text-[10px] text-gray-600 pl-1">
                                            {variantText && <span>• {variantText} </span>}
                                            {addonText && <span>(+{addonText})</span>}
                                        </div>
                                    )}
                                    {item.notes && (
                                        <div className="text-[10px] text-gray-500 italic pl-1">
                                            * {item.notes}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="py-2 border-b border-dashed border-gray-400 text-xs space-y-1">
                    <div className="flex justify-between">
                        <span className="text-gray-600">{t('subtotal', 'Subtotal')}:</span>
                        <span>{formatCurrency(displaySubtotal, currency)}</span>
                    </div>
                    <TaxBreakdownDisplay
                        breakdown={displayTaxBreakdown}
                        amount={displayTaxAmount}
                        rate={displayTaxRate}
                        currency={currency}
                        t={t}
                    />
                    {displayDiscount > 0 && (
                        <div className="flex justify-between text-gray-700">
                            <span>{t('discount', 'Discount')}:</span>
                            <span>-{formatCurrency(displayDiscount, currency)}</span>
                        </div>
                    )}
                    <div className="flex justify-between text-sm font-extrabold pt-1 border-t border-dotted border-gray-300">
                        <span>{t('total', 'TOTAL')}:</span>
                        <span>{formatCurrency(displayTotal, currency)}</span>
                    </div>
                </div>

                {paymentReceipt?.splitPayments?.length > 0 && (
                    <div className="py-2 border-b border-dashed border-gray-400 text-xs space-y-1">
                        <div className="font-bold">{t('checkoutModal.splitAllocation', 'Split allocation')}</div>
                        {paymentReceipt.splitPayments.map((payment, index) => (
                            <div key={`${payment.payer}-${index}`} className="flex justify-between gap-2">
                                <span>
                                    {payment.payer} · {payment.payment_method_label || payment.payment_method || ''} · {payment.payment_status_label || payment.payment_status || ''}
                                    {(payment.receipt_reference || payment.receipt_ref) && (
                                        <span className="block text-gray-500">
                                            {t('checkoutModal.receiptReference', 'Receipt')}: {payment.receipt_reference || payment.receipt_ref}
                                        </span>
                                    )}
                                </span>
                                <span>{formatCurrency(payment.amount, currency)}</span>
                            </div>
                        ))}
                    </div>
                )}

                <div className="text-center pt-2 text-xs space-y-1">
                    <div className="font-bold tracking-wider">
                        {paymentReceipt ? `STATUS: PAID (${paymentReceipt.paymentMethod})` : 'STATUS: UNPAID (CHECK)'}
                    </div>
                    <p className="text-[11px] text-gray-600">{t('thankYouVisit', 'Thank you for your visit!')}</p>
                    <p className="text-[11px] text-gray-500">{t('pleaseComeAgain', 'Please come again')}</p>
                </div>
            </div>

            <style>{`
                @media print {
                    body * {
                        visibility: hidden !important;
                    }

                    #printable-pos-bill, #printable-pos-bill * {
                        visibility: visible !important;
                    }

                    #printable-pos-bill {
                        display: block !important;
                        position: absolute !important;
                        left: 0 !important;
                        top: 0 !important;
                        width: 100% !important;
                        max-width: 80mm !important;
                        margin: 0 auto !important;
                        padding: 6mm 4mm !important;
                        background: #ffffff !important;
                        color: #000000 !important;
                        box-shadow: none !important;
                        border: none !important;
                    }

                    .fixed, .no-print, button, input, textarea, select {
                        display: none !important;
                        visibility: hidden !important;
                    }

                    @page {
                        margin: 4mm;
                        size: auto;
                    }
                }
            `}</style>
        </>
    )
}

export default RightPanelAll