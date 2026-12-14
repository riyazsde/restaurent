import React from 'react';
import { Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import useAuthStore from '../../store/authStore';
import { getFirstEmployeeRoute, hasEmployeePermission } from '../../utils/employeePermissions';

export const EmployeePermissionGuard = ({ permission, children }) => {
    const user = useAuthStore((state) => state.user);
    return hasEmployeePermission(user, permission)
        ? children
        : <Navigate to="/employee/no-access" replace />;
};

export const EmployeeHomeRedirect = () => {
    const user = useAuthStore((state) => state.user);
    return <Navigate to={getFirstEmployeeRoute(user)} replace />;
};

export const EmployeeNoAccess = () => {
    const { t } = useTranslation('employee');
    return (
        <div className="flex min-h-full items-center justify-center p-6">
            <section className="max-w-lg rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center">
                <h1 className="text-xl font-bold text-gray-900">
                    {t('accessDenied.title', 'No sections assigned')}
                </h1>
                <p className="mt-2 text-sm text-gray-700">
                    {t('accessDenied.message', 'Your account does not currently have access to any employee sections. Ask your manager to update your permissions.')}
                </p>
            </section>
        </div>
    );
};
