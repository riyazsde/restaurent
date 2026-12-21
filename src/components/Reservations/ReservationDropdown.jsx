import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FiCheck, FiChevronDown, FiSearch } from 'react-icons/fi';

const ReservationDropdown = ({
    value,
    options = [],
    onChange,
    placeholder,
    searchPlaceholder,
    emptyMessage,
    disabled = false
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const [search, setSearch] = useState('');
    const containerRef = useRef(null);
    const searchRef = useRef(null);
    const selectedOption = options.find((option) => String(option.value) === String(value));
    const filteredOptions = useMemo(() => {
        const query = search.trim().toLowerCase();
        if (!query) return options;
        return options.filter((option) => (
            `${option.label || ''} ${option.description || ''}`.toLowerCase().includes(query)
        ));
    }, [options, search]);

    useEffect(() => {
        if (!isOpen) return undefined;
        const closeOnOutsideClick = (event) => {
            if (!containerRef.current?.contains(event.target)) setIsOpen(false);
        };
        const closeOnEscape = (event) => {
            if (event.key === 'Escape') setIsOpen(false);
        };
        document.addEventListener('mousedown', closeOnOutsideClick);
        document.addEventListener('keydown', closeOnEscape);
        searchRef.current?.focus();
        return () => {
            document.removeEventListener('mousedown', closeOnOutsideClick);
            document.removeEventListener('keydown', closeOnEscape);
        };
    }, [isOpen]);

    return (
        <div ref={containerRef} className="relative">
            <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                disabled={disabled}
                onClick={() => {
                    setSearch('');
                    setIsOpen((open) => !open);
                }}
                className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm text-slate-800 shadow-sm transition hover:border-violet-300 focus:outline-none focus:ring-4 focus:ring-violet-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
            >
                <span className={selectedOption ? 'truncate' : 'truncate text-slate-400'}>
                    {selectedOption?.label || placeholder}
                </span>
                <FiChevronDown className={`shrink-0 text-slate-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>

            {isOpen && (
                <div className="relative z-20 mt-2 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                    <div className="border-b border-slate-100 p-2">
                        <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3">
                            <FiSearch className="shrink-0 text-slate-400" />
                            <input
                                ref={searchRef}
                                type="search"
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder={searchPlaceholder}
                                className="w-full border-0 bg-transparent py-2.5 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:ring-0"
                            />
                        </div>
                    </div>
                    <div role="listbox" className="max-h-52 overflow-y-auto p-1.5">
                        {filteredOptions.length > 0 ? filteredOptions.map((option) => {
                            const isSelected = String(option.value) === String(value);
                            return (
                                <button
                                    key={option.value}
                                    type="button"
                                    role="option"
                                    aria-selected={isSelected}
                                    onClick={() => {
                                        onChange(option.value);
                                        setIsOpen(false);
                                        setSearch('');
                                    }}
                                    className={`flex w-full items-start justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition ${
                                        isSelected
                                            ? 'bg-violet-50 text-violet-900'
                                            : 'text-slate-700 hover:bg-slate-50'
                                    }`}
                                >
                                    <span className="min-w-0">
                                        <span className="block truncate text-sm font-medium">{option.label}</span>
                                        {option.description && (
                                            <span className="mt-0.5 block truncate text-xs text-slate-500">
                                                {option.description}
                                            </span>
                                        )}
                                    </span>
                                    {isSelected && <FiCheck className="mt-0.5 shrink-0 text-violet-700" />}
                                </button>
                            );
                        }) : (
                            <p className="px-3 py-4 text-center text-sm text-slate-500">{emptyMessage}</p>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default ReservationDropdown;
