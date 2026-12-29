export const EMPLOYEE_PERMISSION_OPTIONS = [
    { value: 'dashboard', translationKey: 'dashboard', panel: 'restaurant' },
    { value: 'pos', translationKey: 'pos', panel: 'restaurant' },
    { value: 'orders', translationKey: 'orders', panel: 'restaurant' },
    { value: 'kitchen', translationKey: 'kitchen', panel: 'both', group: 'employee' },
    { value: 'floor_plan', translationKey: 'floorPlan', panel: 'restaurant' },
    { value: 'customers', translationKey: 'customers', panel: 'restaurant' },
    { value: 'invoices', translationKey: 'invoices', panel: 'restaurant' },
    { value: 'reports', translationKey: 'reports', panel: 'restaurant' },
    { value: 'employee_management', translationKey: 'users', panel: 'restaurant' },
    { value: 'menu_items', translationKey: 'menuItems', panel: 'restaurant' },
    { value: 'inventory', translationKey: 'inventory', panel: 'restaurant' },
    { value: 'quick_orders', translationKey: 'quickOrders', panel: 'employee' },
    { value: 'tables', translationKey: 'tables', panel: 'employee' },
    { value: 'order_history', translationKey: 'orderHistory', panel: 'employee' },
    { value: 'reservations', translationKey: 'reservations', panel: 'both' },
    { value: 'team_chats', translationKey: 'teamChats', panel: 'employee' },
    { value: 'attendance', translationKey: 'attendance', panel: 'employee' },
    { value: 'work_shifts', translationKey: 'workShifts', panel: 'employee' },
    { value: 'sales_performance', translationKey: 'salesPerformance', panel: 'employee' },
    { value: 'training', translationKey: 'training', panel: 'employee' },
    { value: 'payment_collection', translationKey: 'paymentCollection', panel: 'employee' },
    { value: 'settings', translationKey: 'settings', panel: 'both' }
];

export const EMPLOYEE_PERMISSION_ROUTES = [
    { permission: 'quick_orders', path: '/employee/quick-order' },
    { permission: 'kitchen', path: '/employee/kitchen' },
    { permission: 'tables', path: '/employee/table' },
    { permission: 'order_history', path: '/employee/order-history' },
    { permission: 'reservations', path: '/employee/reservations' },
    { permission: 'team_chats', path: '/employee/team-chats' },
    { permission: 'attendance', path: '/employee/attendance' },
    { permission: 'sales_performance', path: '/employee/sales-performance' },
    { permission: 'work_shifts', path: '/employee/work-shifts' },
    { permission: 'settings', path: '/employee/settings' }
];

export const RESTAURANT_PANEL_PERMISSION_ROUTES = [
    { permission: 'dashboard', path: '/dashboard/home' },
    { permission: 'pos', path: '/dashboard/pos' },
    { permission: 'orders', path: '/dashboard/orders' },
    { permission: 'kitchen', path: '/dashboard/kitchen' },
    { permission: 'floor_plan', path: '/dashboard/floorplan' },
    { permission: 'reservations', path: '/dashboard/reservations' },
    { permission: 'customers', path: '/dashboard/customers' },
    { permission: 'invoices', path: '/dashboard/invoice' },
    { permission: 'tables', path: '/dashboard/tables' },
    { permission: 'menu_items', path: '/dashboard/menuitems' },
    { permission: 'reports', path: '/dashboard/reports' },
    { permission: 'inventory', path: '/dashboard/inventory' },
    { permission: 'employee_management', path: '/dashboard/employee' },
    { permission: 'settings', path: '/dashboard/settings' }
];

const PERMISSION_ALIASES = {
    'floor plan': 'floor_plan',
    'quick orders': 'quick_orders',
    'order history': 'order_history',
    'kitchen orders': 'kitchen',
    'team chats': 'team_chats',
    'work shifts': 'work_shifts',
    'sales performance': 'sales_performance',
    'employee management': 'employee_management',
    'menu items': 'menu_items',
    'payment collection': 'payment_collection',
    users: 'team_chats'
};

const LEGACY_PERMISSION_GRANTS = {
    quick_orders: ['pos'],
    tables: ['floor_plan'],
    order_history: ['orders'],
    team_chats: ['users'],
    attendance: ['dashboard'],
    work_shifts: ['dashboard'],
    sales_performance: ['reports']
};

const normalizePermission = (permission) => {
    const normalized = String(permission || '').trim().toLowerCase();
    return PERMISSION_ALIASES[normalized] || normalized;
};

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
        user?.permissions
        ?? user?.Permissions
        ?? user?.employee?.permissions
        ?? user?.Employee?.permissions
        ?? user?.Role_id?.permissions
        ?? user?.role?.permissions
    );
    const requestedPermission = normalizePermission(permission);
    const acceptedGrants = LEGACY_PERMISSION_GRANTS[requestedPermission] || [];
    return grantedPermissions.includes('all')
        || grantedPermissions.includes(requestedPermission)
        || acceptedGrants.some((grant) => grantedPermissions.includes(normalizePermission(grant)));
};

export const isRestaurantOwnerAccount = (user) =>
    String(user?.Role_id?.role_name || '').trim().toLowerCase() === 'restaurant';

export const isRestaurantStaffAccount = (user, userRole) =>
    !isRestaurantOwnerAccount(user)
    && (
        String(user?.account_type || '').trim().toLowerCase() === 'employee'
        || userRole === 'Employee'
    );

export const hasRestaurantPanelAccess = (user) =>
    ['restaurant', 'both'].includes(
        String(user?.panel_access || user?.panelAccess || '').trim().toLowerCase()
    );

export const hasRestaurantPanelPermission = (user, permission) => {
    const grantedPermissions = normalizeEmployeePermissions(
        user?.permissions
        ?? user?.Permissions
        ?? user?.employee?.permissions
        ?? user?.Employee?.permissions
        ?? user?.Employee_id?.permissions
    );
    const requestedPermission = normalizePermission(permission);
    return grantedPermissions.includes('all') || grantedPermissions.includes(requestedPermission);
};

export const getFirstRestaurantPanelRoute = (user) => (
    RESTAURANT_PANEL_PERMISSION_ROUTES.find(({ permission }) => (
        hasRestaurantPanelPermission(user, permission)
    ))?.path || '/dashboard/access-denied'
);

export const getFirstEmployeeRoute = (user) => (
    EMPLOYEE_PERMISSION_ROUTES.find(({ permission }) => hasEmployeePermission(user, permission))?.path
    || '/employee/no-access'
);

export const getEmployeePostLoginRoute = (user) => {
    const role = String(
        user?.role?.role_name
        || user?.role
        || user?.Role_id?.role_name
        || user?.Role
        || ''
    ).trim().toLowerCase();
    const panelAccess = String(
        user?.panel_access
        || user?.panelAccess
        || user?.employee?.panel_access
        || user?.Employee?.panel_access
        || user?.Employee_id?.panel_access
        || 'both'
    ).toLowerCase();

    return panelAccess === 'restaurant' || (role === 'manager' && panelAccess === 'both')
        ? '/dashboard/home'
        : '/employee';
};

export const getRestaurantPostLoginRoute = (user) => {
    return hasRestaurantPanelAccess(user)
        ? getFirstRestaurantPanelRoute(user)
        : '/employee';
};
