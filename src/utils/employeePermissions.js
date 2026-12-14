export const EMPLOYEE_PERMISSION_OPTIONS = [
    { value: 'Dashboard', translationKey: 'dashboard' },
    { value: 'POS', translationKey: 'pos' },
    { value: 'Orders', translationKey: 'orders' },
    { value: 'Kitchen', translationKey: 'kitchen' },
    { value: 'Floor Plan', translationKey: 'floorPlan' },
    { value: 'Reservations', translationKey: 'reservations' },
    { value: 'Customers', translationKey: 'customers' },
    { value: 'Invoices', translationKey: 'invoices' },
    { value: 'Feedbacks', translationKey: 'feedbacks' },
    { value: 'Reports', translationKey: 'reports' },
    { value: 'Users', translationKey: 'users' },
    { value: 'Settings', translationKey: 'settings' }
];

export const EMPLOYEE_PERMISSION_ROUTES = [
    { permission: 'POS', path: '/employee/quick-order' },
    { permission: 'Kitchen', path: '/employee/kitchen' },
    { permission: 'Floor Plan', path: '/employee/table' },
    { permission: 'Orders', path: '/employee/order-history' },
    { permission: 'Reservations', path: '/employee/reservations' },
    { permission: 'Users', path: '/employee/team-chats' },
    { permission: 'Dashboard', path: '/employee/attendance' },
    { permission: 'Reports', path: '/employee/sales-performance' },
    { permission: 'Settings', path: '/employee/settings' }
];

const normalizePermission = (permission) => String(permission || '').trim().toLowerCase();

export const normalizeEmployeePermissions = (permissions) => {
    if (Array.isArray(permissions)) {
        return permissions.map(normalizePermission).filter(Boolean);
    }

    if (typeof permissions !== 'string' || !permissions.trim()) {
        return [];
    }

    try {
        const parsed = JSON.parse(permissions);
        if (Array.isArray(parsed)) {
            return parsed.map(normalizePermission).filter(Boolean);
        }
    } catch {
        return permissions.split(',').map(normalizePermission).filter(Boolean);
    }

    return permissions.split(',').map(normalizePermission).filter(Boolean);
};

export const hasEmployeePermission = (user, permission) => {
    const grantedPermissions = normalizeEmployeePermissions(
        user?.permissions ?? user?.Permissions
    );
    return grantedPermissions.includes('all')
        || grantedPermissions.includes(normalizePermission(permission));
};

export const getFirstEmployeeRoute = (user) => (
    EMPLOYEE_PERMISSION_ROUTES.find(({ permission }) => hasEmployeePermission(user, permission))?.path
    || '/employee/no-access'
);
