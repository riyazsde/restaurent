import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MdKeyboardArrowDown } from 'react-icons/md';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
    filterPosTableGroups,
    getPosTableGroups,
    getPosTableId,
    getPosTableLabel
} from './utils/tablePickerUtils';

const PosTablePicker = ({ tables, floors, value, onChange, onOpenChange }) => {
    const { t } = useTranslation('pos');
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const pickerRef = useRef(null);
    const groups = useMemo(
        () => getPosTableGroups(tables, floors, t),
        [tables, floors, t]
    );
    const filteredGroups = useMemo(
        () => filterPosTableGroups(groups, searchTerm),
        [groups, searchTerm]
    );
    const selectedOption = groups
        .flatMap((group) => group.options)
        .find((option) => {
            const selectedId = getPosTableId(value);
            return selectedId != null
                ? String(getPosTableId(option.table)) === String(selectedId)
                : option.table === value;
        });
    const selectedLabel = selectedOption?.label || getPosTableLabel(value, floors, t) || '';

    const updateOpenState = (open) => {
        setIsOpen(open);
        if (onOpenChange) onOpenChange(open);
        if (!open) setSearchTerm('');
    };

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (pickerRef.current && !pickerRef.current.contains(event.target)) {
                updateOpenState(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [onOpenChange]);

    return (
        <div className="relative w-full" ref={pickerRef}>
            <button
                type="button"
                aria-expanded={isOpen}
                aria-haspopup="listbox"
                aria-label={t('selectTable', 'Select Table')}
                onClick={() => updateOpenState(!isOpen)}
                className="flex items-center justify-between w-full px-4 py-3 bg-gradient-to-b from-[#6A1B9A1A] to-[#D32F2F1A] rounded-lg text-left text-sm font-manrope font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-brand-primary"
            >
                <span className="truncate">{selectedLabel || t('selectTable', 'Select Table')}</span>
                <MdKeyboardArrowDown
                    size={20}
                    className={`shrink-0 transition-transform duration-200 text-gray-700 ${isOpen ? 'rotate-180' : ''}`}
                />
            </button>
            {isOpen && (
                <div className="absolute z-50 mt-1 w-full bg-white border border-gray-200 rounded-md shadow-lg">
                    <div className="p-2 border-b border-gray-100">
                        <input
                            type="search"
                            value={searchTerm}
                            onChange={(event) => setSearchTerm(event.target.value)}
                            placeholder={t('searchTables', 'Search tables, floor, or number...')}
                            aria-label={t('searchTables', 'Search tables, floor, or number...')}
                            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-purple-500"
                        />
                    </div>
                    <div role="listbox" aria-label={t('selectTable', 'Select Table')} className="max-h-56 overflow-y-auto">
                        {filteredGroups.length > 0 ? filteredGroups.map((group) => (
                            <div key={group.floorName}>
                                <div className="sticky top-0 px-3 py-1.5 bg-gray-50 text-xs font-semibold text-gray-500">
                                    {group.floorName}
                                </div>
                                {group.options.map((option) => {
                                    const optionId = getPosTableId(option.table);
                                    const selectedId = getPosTableId(value);
                                    const isSelected = selectedId != null
                                        ? String(optionId) === String(selectedId)
                                        : option.table === value;
                                    return (
                                        <button
                                            key={option.key}
                                            type="button"
                                            role="option"
                                            aria-selected={isSelected}
                                            onClick={() => {
                                                onChange(option.table);
                                                updateOpenState(false);
                                            }}
                                            className={`block w-full px-3 py-2 text-left text-sm transition-colors ${
                                                isSelected
                                                    ? 'bg-purple-50 text-[#A62673] font-medium'
                                                    : 'text-gray-700 hover:bg-gray-50'
                                            }`}
                                        >
                                            {option.label}
                                        </button>
                                    );
                                })}
                            </div>
                        )) : (
                            <div className="px-3 py-3 text-sm text-gray-500">
                                {groups.length > 0 ? (
                                    t('noTablesFound', 'No tables match your search')
                                ) : (
                                    <>
                                        <p>{t('noAvailableTables', 'No available tables to select.')}</p>
                                        <Link
                                            to="/dashboard/floorplan"
                                            className="inline-block mt-1 text-purple-700 underline hover:text-purple-900"
                                        >
                                            {t('openFloorPlan', 'Open Floor Plan')}
                                        </Link>
                                    </>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default PosTablePicker;
