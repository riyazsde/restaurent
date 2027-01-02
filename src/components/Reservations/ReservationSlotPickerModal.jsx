import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    FaCalendarAlt,
    FaCheck,
    FaChevronLeft,
    FaChevronRight,
    FaMoon,
    FaSun,
    FaTimes,
    FaUtensils
} from 'react-icons/fa';
import { MdKeyboardArrowDown } from 'react-icons/md';
import {
    formatUtcSlotTimeRange,
    getBrowserTimeZone
} from '../../utils/reservationSlotTime';

const SLOT_GROUP_STYLES = {
    morning: { icon: FaSun, color: 'bg-green-50 text-green-900', accent: 'text-green-700' },
    lunch: { icon: FaUtensils, color: 'bg-amber-50 text-amber-900', accent: 'text-amber-700' },
    dinner: { icon: FaMoon, color: 'bg-violet-50 text-violet-900', accent: 'text-violet-700' }
};

const getDateKey = (value) => {
    const date = String(value || '').trim();
    const isoDate = date.match(/^(\d{4}-\d{2}-\d{2})/);
    if (isoDate) return isoDate[1];
    const dayFirstDate = date.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (!dayFirstDate) return '';
    return `${dayFirstDate[3]}-${dayFirstDate[2].padStart(2, '0')}-${dayFirstDate[1].padStart(2, '0')}`;
};

const getCalendarDate = (value) => {
    const dateKey = getDateKey(value);
    return new Date(dateKey ? `${dateKey}T12:00:00` : value);
};

const normalizeSlotGroup = (value) => String(value || 'other')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]*slots?$/, '');

const ReservationSlotPickerModal = ({
    isOpen,
    onClose,
    availableSlots = [],
    selectedDate = '',
    onDateChange,
    selectedSlot = '',
    onSelectSlot,
    isLoading = false,
    hasError = false
}) => {
    const { t, i18n } = useTranslation('reservation');
    const [visibleStart, setVisibleStart] = useState(0);
    const [isMonthMenuOpen, setIsMonthMenuOpen] = useState(false);
    const locale = String(i18n.resolvedLanguage || i18n.language || 'en').startsWith('en')
        ? 'en-GB'
        : i18n.resolvedLanguage || i18n.language || 'fr-FR';
    const browserTimeZone = getBrowserTimeZone();

    const slotsByDate = useMemo(() => {
        const groups = new Map();
        availableSlots.forEach((slot) => {
            const date = getDateKey(slot.date);
            if (!date) return;
            const group = groups.get(date) || { date, day: slot.day, slots: [] };
            group.slots.push(slot);
            groups.set(date, group);
        });
        return Array.from(groups.values()).sort((first, second) => first.date.localeCompare(second.date));
    }, [availableSlots]);

    const selectedDateKey = getDateKey(selectedDate);
    const selectedDateGroup = slotsByDate.find((group) => group.date === selectedDateKey);
    const availableMonths = Array.from(new Set(slotsByDate.map((group) => group.date.slice(0, 7))));
    const selectedMonth = selectedDateKey.slice(0, 7);
    const displayedMonth = availableMonths.includes(selectedMonth) ? selectedMonth : availableMonths[0] || '';
    const visibleDays = slotsByDate.slice(visibleStart, visibleStart + 7);
    const maxVisibleStart = Math.max(0, slotsByDate.length - 7);
    const selectedDateValue = selectedDateKey ? getCalendarDate(selectedDateKey) : null;
    const dateLabel = selectedDateValue && !Number.isNaN(selectedDateValue.getTime())
        ? new Intl.DateTimeFormat(locale, {
            weekday: 'short',
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        }).format(selectedDateValue)
        : selectedDateKey;
    const selectedSlotData = selectedDateGroup?.slots.find(
        (slot) => String(slot.slot_id) === String(selectedSlot)
    );

    useEffect(() => {
        if (!isOpen || slotsByDate.length === 0) return;
        const selectedIndex = slotsByDate.findIndex((group) => group.date === selectedDateKey);
        if (selectedIndex < 0) {
            setVisibleStart(0);
            if (!selectedDateKey) {
                onDateChange(slotsByDate[0].date);
                onSelectSlot('');
            }
            return;
        }
        if (selectedIndex < visibleStart || selectedIndex >= visibleStart + 7) {
            setVisibleStart(Math.min(selectedIndex, maxVisibleStart));
        }
    }, [isOpen, maxVisibleStart, onDateChange, onSelectSlot, selectedDateKey, slotsByDate]);

    useEffect(() => {
        if (!isOpen) return undefined;
        const closeOnEscape = (event) => {
            if (event.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', closeOnEscape);
        return () => window.removeEventListener('keydown', closeOnEscape);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const changeDate = (date) => {
        onDateChange(date);
        onSelectSlot('');
    };

    const moveDateWindow = (start) => {
        const nextStart = Math.max(0, Math.min(maxVisibleStart, start));
        setVisibleStart(nextStart);
    };

    return (
        <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-sm sm:p-6"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="reservation-slot-picker-title"
                className="max-h-[92vh] w-full max-w-[900px] overflow-y-auto rounded-[26px] bg-[#FCF9FC] p-4 shadow-2xl sm:p-7"
            >
                <div className="mx-auto w-full max-w-[850px]">
                    <header className="mb-5 flex items-center gap-4">
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label={t('slotPicker.back', 'Back to reservation')}
                            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-slate-900 shadow-sm transition hover:bg-slate-100"
                        >
                            <FaChevronLeft />
                        </button>
                        <div className="min-w-0 flex-1">
                            <h2 id="reservation-slot-picker-title" className="text-2xl font-extrabold leading-tight text-slate-950 sm:text-3xl">
                                {t('slotPicker.title', 'Book a Slot')}
                            </h2>
                            <p className="text-sm font-medium text-slate-700 sm:text-base">
                                {t('slotPicker.subtitle', 'Choose a date and preferred time slot')}
                            </p>
                            <p className="text-xs font-medium text-slate-500">
                                {t('slotPicker.localTimeZone', {
                                    timeZone: browserTimeZone
                                })}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label={t('slotPicker.close', 'Close')}
                            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-slate-700 shadow-sm transition hover:bg-slate-100 hover:text-slate-950"
                        >
                            <FaTimes className="text-lg" aria-hidden="true" />
                        </button>
                    </header>

                    <section className="mb-4 rounded-[24px] border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                        <div className="mb-3 flex items-center justify-between gap-3">
                            <button
                                type="button"
                                onClick={() => moveDateWindow(visibleStart - 7)}
                                disabled={visibleStart === 0 || slotsByDate.length === 0}
                                aria-label={t('slotPicker.previousDates', 'Previous dates')}
                                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-50 text-slate-900 transition hover:bg-slate-100 disabled:opacity-40"
                            >
                                <FaChevronLeft />
                            </button>

                            <div className="relative">
                                <button
                                    type="button"
                                    aria-expanded={isMonthMenuOpen}
                                    aria-label={t('slotPicker.chooseMonth')}
                                    onClick={() => setIsMonthMenuOpen((isOpenNow) => !isOpenNow)}
                                    className="flex h-12 min-w-0 max-w-[245px] items-center gap-3 rounded-full border border-slate-100 bg-slate-50 px-4 text-slate-950 transition hover:bg-slate-100"
                                >
                                    <FaCalendarAlt className="shrink-0 text-lg text-slate-800" />
                                    <span className="truncate text-base font-bold sm:text-lg">
                                        {displayedMonth
                                            ? new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' })
                                                .format(getCalendarDate(`${displayedMonth}-01`))
                                            : t('slotPicker.chooseMonth')}
                                    </span>
                                    <MdKeyboardArrowDown className={`shrink-0 text-xl transition-transform ${isMonthMenuOpen ? 'rotate-180' : ''}`} />
                                </button>
                                {isMonthMenuOpen && (
                                    <div className="absolute left-0 top-full z-20 mt-2 max-h-56 w-[245px] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                                        {availableMonths.map((month) => {
                                            const date = getCalendarDate(`${month}-01`);
                                            const label = Number.isNaN(date.getTime())
                                                ? month
                                                : new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(date);
                                            return (
                                                <button
                                                    key={month}
                                                    type="button"
                                                    onClick={() => {
                                                        const monthIndex = slotsByDate.findIndex(
                                                            (group) => group.date.startsWith(month)
                                                        );
                                                        if (monthIndex >= 0) {
                                                            setVisibleStart(Math.min(monthIndex, maxVisibleStart));
                                                            changeDate(slotsByDate[monthIndex].date);
                                                        }
                                                        setIsMonthMenuOpen(false);
                                                    }}
                                                    className={`w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${
                                                        month === displayedMonth
                                                            ? 'bg-violet-50 text-violet-800'
                                                            : 'text-slate-700 hover:bg-slate-50'
                                                    }`}
                                                >
                                                    {label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            <button
                                type="button"
                                onClick={() => moveDateWindow(visibleStart + 7)}
                                disabled={visibleStart >= maxVisibleStart || slotsByDate.length === 0}
                                aria-label={t('slotPicker.nextDates', 'Next dates')}
                                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-50 text-slate-900 transition hover:bg-slate-100 disabled:opacity-40"
                            >
                                <FaChevronRight />
                            </button>
                        </div>

                        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                            {visibleDays.map((dateGroup) => {
                                const date = getCalendarDate(dateGroup.date);
                                const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(date);
                                const dayNumber = new Intl.DateTimeFormat(locale, { day: 'numeric' }).format(date);
                                const isSelected = selectedDateKey === dateGroup.date;
                                return (
                                    <button
                                        key={dateGroup.date}
                                        type="button"
                                        aria-pressed={isSelected}
                                        onClick={() => changeDate(dateGroup.date)}
                                        className={`flex min-h-[72px] min-w-0 flex-col items-center justify-center rounded-2xl px-1 py-2 transition-colors sm:min-h-[80px] ${
                                            isSelected
                                                ? 'bg-gradient-to-br from-[#9E2880] to-[#C1436E] font-semibold text-white shadow-[0_8px_18px_rgba(158,40,128,0.2)]'
                                                : 'bg-slate-50 text-slate-800 hover:bg-purple-50'
                                        }`}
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
                                ? t('slotPicker.availableForDate', 'Available slots for {{date}}', { date: dateLabel })
                                : t('slotPicker.noSlotsForDate', 'No slots available for this date')}
                        </h3>
                        {isLoading ? (
                            <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-600">
                                {t('form.checkingAvailability')}
                            </p>
                        ) : hasError ? (
                            <p role="alert" className="rounded-xl bg-red-50 px-4 py-6 text-center text-sm text-red-700">
                                {t('validation.capacityCheckFailed')}
                            </p>
                        ) : !selectedDateGroup ? (
                            <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-600">
                                {t('form.noTableSlots')}
                            </p>
                        ) : (
                            <div className="space-y-5">
                                {[...new Set(selectedDateGroup.slots.map((slot) => normalizeSlotGroup(slot.slots)))].map((group) => {
                                    const groupSlots = selectedDateGroup.slots.filter(
                                        (slot) => normalizeSlotGroup(slot.slots) === group
                                    );
                                    const style = SLOT_GROUP_STYLES[group] || {
                                        icon: FaCalendarAlt,
                                        color: 'bg-slate-50 text-slate-900',
                                        accent: 'text-slate-700'
                                    };
                                    const GroupIcon = style.icon;
                                    const firstRange = formatUtcSlotTimeRange(
                                        groupSlots[0]?.date || selectedDateGroup.date,
                                        groupSlots[0]?.slots_time
                                    ).split(/\s*[-–—]\s*/);
                                    const lastRange = formatUtcSlotTimeRange(
                                        groupSlots[groupSlots.length - 1]?.date || selectedDateGroup.date,
                                        groupSlots[groupSlots.length - 1]?.slots_time
                                    ).split(/\s*[-–—]\s*/);
                                    const periodRange = firstRange[0] && lastRange.length > 1
                                        ? `${firstRange[0]} – ${lastRange[lastRange.length - 1]}`
                                        : '';
                                    const labelKey = group === 'morning' || group === 'lunch' || group === 'dinner'
                                        ? `slots.${group}`
                                        : '';
                                    return (
                                        <section key={group}>
                                            <div className={`mb-2 flex min-h-10 items-center justify-between gap-2 rounded-xl px-3 py-2 ${style.color}`}>
                                                <div className="flex min-w-0 items-center gap-2">
                                                    <GroupIcon className={`shrink-0 text-lg ${style.accent}`} />
                                                    <span className="truncate text-sm font-bold sm:text-base">
                                                        {labelKey
                                                            ? t(labelKey, group)
                                                            : `${groupSlots[0]?.slots || group} ${t('slotPicker.slotsSuffix', 'Slots')}`}
                                                    </span>
                                                </div>
                                                {periodRange && <span className="shrink-0 text-xs font-medium sm:text-sm">{periodRange}</span>}
                                            </div>
                                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
                                                {groupSlots.map((slot, index) => {
                                                    const isSelected = String(selectedSlot) === String(slot.slot_id);
                                                    return (
                                                        <button
                                                            key={slot.slot_id || `${slot.slots_time}-${index}`}
                                                            type="button"
                                                            aria-pressed={isSelected}
                                                            onClick={() => onSelectSlot(isSelected ? '' : slot.slot_id)}
                                                            className={`relative min-h-[46px] rounded-xl border-2 px-3 py-2 text-sm font-semibold transition-all ${
                                                                isSelected
                                                                    ? 'border-transparent bg-gradient-to-r from-[#9E2880] to-[#C1436E] text-white shadow-sm'
                                                                    : 'border-slate-200 bg-white text-slate-900 hover:border-purple-300 hover:bg-purple-50'
                                                            }`}
                                                        >
                                                            {formatUtcSlotTimeRange(
                                                                slot.date || selectedDateGroup.date,
                                                                slot.slots_time
                                                            )}
                                                            {isSelected && <FaCheck className="absolute right-3 top-1/2 -translate-y-1/2" aria-hidden="true" />}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </section>
                                    );
                                })}
                            </div>
                        )}
                    </section>

                    <footer className="mt-4 flex flex-col-reverse items-stretch justify-between gap-3 sm:flex-row sm:items-center">
                        <p className="min-h-5 text-sm font-medium text-slate-600">
                            {selectedSlot
                                ? t('slotPicker.selectedTime', {
                                    time: formatUtcSlotTimeRange(
                                        selectedSlotData?.date || selectedDateGroup?.date,
                                        selectedSlotData?.slots_time
                                    )
                                })
                                : ''}
                        </p>
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={!selectedSlot}
                            className="min-h-12 rounded-xl bg-gradient-to-r from-[#9E2880] to-[#C1436E] px-6 text-sm font-bold text-white shadow-lg shadow-purple-200 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {t('slotPicker.confirm')}
                        </button>
                    </footer>
                </div>
            </div>
        </div>
    );
};

export default ReservationSlotPickerModal;
