import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronRight, Plus, Settings2, Users } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useEmployeeCategories, useEmployeeStatistics } from '../../hooks/queries/useEmployee';
import EmployeeCategoryManager from './EmployeeCategoryManager';

const Employee = () => {
    const { t } = useTranslation('employee');
    const navigate = useNavigate();
    const [isCategoryManagerOpen, setIsCategoryManagerOpen] = useState(false);
    const {
        data: categories = [],
        isLoading,
        isError,
        error,
        refetch
    } = useEmployeeCategories(false);
    const {
        data: stats,
        isLoading: isLoadingStats,
        isError: isStatsError,
        error: statsError
    } = useEmployeeStatistics();

    const roleCards = useMemo(() => {
        const byRole = stats?.by_role || {};
        return categories
            .filter((category) => category.active !== false)
            .map((category) => {
                const apiRole = category.role || category.name;
                const matchingRole = Object.keys(byRole).find(
                    (role) => role.toLowerCase() === String(apiRole || '').toLowerCase()
                );
                const roleStats = matchingRole ? byRole[matchingRole] : null;
                return {
                    key: category._id || apiRole,
                    apiRole,
                    title: category.name || apiRole,
                    description: category.description || t('categories.defaultDescription', 'Employees assigned to the {{category}} category.', {
                        category: category.name || apiRole
                    }),
                    employeeCount: Number(roleStats?.count) || 0
                };
            });
    }, [categories, stats, t]);

    const handleCardClick = (role) => {
        navigate('/dashboard/employee/list', {
            state: {
                roleName: role.title,
                apiRole: role.apiRole
            }
        });
    };

    return (
        <div className="p-4 sm:p-6 lg:p-8 font-[Poppins]">
            <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <h2 className="text-2xl font-bold tracking-tight text-black sm:text-[32px]">
                    {t('title', 'Employee Details')}
                </h2>
                <div className="flex flex-wrap gap-3">
                    <button
                        type="button"
                        onClick={() => setIsCategoryManagerOpen(true)}
                        className="inline-flex items-center gap-2 rounded-xl border border-purple-200 bg-white px-4 py-2.5 text-sm font-semibold text-purple-800 shadow-sm transition hover:bg-purple-50"
                    >
                        <Settings2 size={17} aria-hidden="true" />
                        {t('categories.manage', 'Manage categories')}
                    </button>
                    <button
                        type="button"
                        onClick={() => navigate('/dashboard/employee/create')}
                        style={{ background: 'linear-gradient(90deg, #7B1FA2 0%, #C2185B 100%)' }}
                        className="inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
                    >
                        <span>{t('createEmployee', 'Create Employee')}</span>
                        <Plus size={16} strokeWidth={2.5} aria-hidden="true" />
                    </button>
                </div>
            </div>

            {isError ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800" role="alert">
                    <p>{error?.message || t('categories.loadError', 'Unable to load categories.')}</p>
                    <button type="button" onClick={() => refetch()} className="mt-2 font-semibold underline">
                        {t('categories.retry', 'Try again')}
                    </button>
                </div>
            ) : isLoading ? (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3" aria-label={t('loading', 'Loading...')}>
                    {[1, 2, 3].map((item) => (
                        <div key={item} className="min-h-48 animate-pulse rounded-[20px] border border-gray-100 bg-white p-6 shadow-sm">
                            <div className="mb-3 h-6 w-1/2 rounded bg-gray-200" />
                            <div className="mb-2 h-3 w-full rounded bg-gray-200" />
                            <div className="h-3 w-4/5 rounded bg-gray-200" />
                        </div>
                    ))}
                </div>
            ) : roleCards.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-purple-200 bg-white px-6 py-12 text-center">
                    <Users className="mx-auto mb-3 text-purple-700" size={32} aria-hidden="true" />
                    <p className="mb-4 text-sm text-gray-600">{t('noRolesFound', 'No active categories found. Create one to get started.')}</p>
                    <button
                        type="button"
                        onClick={() => setIsCategoryManagerOpen(true)}
                        className="rounded-lg bg-purple-700 px-4 py-2 text-sm font-semibold text-white hover:bg-purple-800"
                    >
                        {t('categories.add', 'Add category')}
                    </button>
                </div>
            ) : (
                <>
                    {isStatsError && (
                        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="alert">
                            {statsError?.message || t('categories.statisticsError', 'Employee totals could not be loaded.')}
                        </p>
                    )}
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                        {roleCards.map((role) => (
                            <button
                                key={role.key}
                                type="button"
                                onClick={() => handleCardClick(role)}
                                className="group flex min-h-48 flex-col rounded-[20px] border border-gray-100 bg-white p-6 text-left shadow-sm transition hover:border-purple-200 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-purple-400"
                            >
                                <div className="mb-6 flex items-start justify-between gap-3">
                                    <div>
                                        <h3 className="mb-2 text-xl font-bold text-black">{role.title}</h3>
                                        <p className="text-sm leading-relaxed text-gray-600">
                                            {role.description}
                                        </p>
                                    </div>
                                    <ChevronRight className="mt-1 shrink-0 text-purple-700 transition-transform group-hover:translate-x-1" size={20} aria-hidden="true" />
                                </div>
                                <div className="mt-auto flex items-center gap-3 rounded-xl bg-purple-50 px-4 py-3">
                                    <Users className="text-purple-700" size={18} aria-hidden="true" />
                                    <span className="text-lg font-bold text-gray-900">
                                        {isLoadingStats ? '...' : role.employeeCount}
                                    </span>
                                    <span className="text-sm text-gray-600">
                                        {role.employeeCount === 1
                                            ? t('categories.employee', 'employee')
                                            : t('categories.employeeCount', 'employees')}
                                    </span>
                                </div>
                            </button>
                        ))}
                    </div>
                </>
            )}

            {isCategoryManagerOpen && <EmployeeCategoryManager onClose={() => setIsCategoryManagerOpen(false)} />}
        </div>
    );
};

export default Employee;