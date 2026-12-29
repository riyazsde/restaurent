import {
  getEmployeePostLoginRoute,
  getFirstRestaurantPanelRoute,
  getFirstEmployeeRoute,
  getRestaurantPostLoginRoute,
  hasEmployeePermission,
  hasRestaurantPanelAccess,
  hasRestaurantPanelPermission,
  isRestaurantOwnerAccount,
  isRestaurantStaffAccount,
  normalizeEmployeePermissions
} from './employeePermissions';

describe('employee permissions', () => {
  test('normalizes arrays and serialized permission lists', () => {
    expect(normalizeEmployeePermissions([' POS ', 'Orders'])).toEqual(['pos', 'orders']);
    expect(normalizeEmployeePermissions('["POS","Kitchen"]')).toEqual(['pos', 'kitchen']);
    expect(normalizeEmployeePermissions('POS, Orders')).toEqual(['pos', 'orders']);
    expect(normalizeEmployeePermissions([' Kitchen Orders '])).toEqual(['kitchen']);
  });

  test('checks grants without treating an empty permission list as access', () => {
    expect(hasEmployeePermission({ permissions: ['POS'] }, 'pos')).toBe(true);
    expect(hasEmployeePermission({ permissions: ['All'] }, 'Settings')).toBe(true);
    expect(hasEmployeePermission({ permissions: [] }, 'POS')).toBe(false);
    expect(hasEmployeePermission({}, 'POS')).toBe(false);
  });

  test('matches canonical API permissions and legacy grants for employee routes', () => {
    expect(hasEmployeePermission({ permissions: ['quick_orders'] }, 'quick_orders')).toBe(true);
    expect(hasEmployeePermission({ permissions: ['POS'] }, 'quick_orders')).toBe(true);
    expect(hasEmployeePermission({ permissions: ['work_shifts'] }, 'work_shifts')).toBe(true);
    expect(hasEmployeePermission({ Role_id: { permissions: ['employee_management'] } }, 'employee_management')).toBe(true);
    expect(normalizeEmployeePermissions(['Floor Plan', 'Users', 'Payment Collection'])).toEqual([
      'floor_plan',
      'team_chats',
      'payment_collection'
    ]);
  });

  test('chooses the first authorized route for employee dashboard entry', () => {
    expect(getFirstEmployeeRoute({ permissions: ['Orders'] })).toBe('/employee/order-history');
    expect(getFirstEmployeeRoute({ permissions: [] })).toBe('/employee/no-access');
  });

  test('routes managers with restaurant panel access to the restaurant panel', () => {
    expect(getEmployeePostLoginRoute({ role: 'Manager', panel_access: 'both' })).toBe('/dashboard/home');
    expect(getEmployeePostLoginRoute({ role: 'Manager', panel_access: 'employee' })).toBe('/employee');
    expect(getEmployeePostLoginRoute({ role: 'Waiter', panel_access: 'both' })).toBe('/employee');
    expect(getEmployeePostLoginRoute({ role: 'Waiter', panel_access: 'restaurant' })).toBe('/dashboard/home');
  });

  test('recognizes restaurant owners and restaurant-panel staff access', () => {
    expect(isRestaurantOwnerAccount({ Role_id: { role_name: 'Restaurant' } })).toBe(true);
    expect(isRestaurantOwnerAccount({ role: 'Restaurant' })).toBe(false);
    expect(isRestaurantStaffAccount({ account_type: 'employee' }, null)).toBe(true);
    expect(hasRestaurantPanelAccess({ panel_access: 'restaurant' })).toBe(true);
    expect(hasRestaurantPanelAccess({ panel_access: 'both' })).toBe(true);
    expect(hasRestaurantPanelAccess({ panel_access: 'employee' })).toBe(false);
  });

  test('restricts restaurant permissions to explicit grants and selects the first allowed page', () => {
    const manager = {
      account_type: 'employee',
      panel_access: 'both',
      permissions: ['dashboard', 'reports', 'inventory']
    };

    expect(hasRestaurantPanelPermission(manager, 'reports')).toBe(true);
    expect(hasRestaurantPanelPermission(manager, 'employee_management')).toBe(false);
    expect(hasRestaurantPanelPermission({ permissions: ['dashboard'] }, 'attendance')).toBe(false);
    expect(getFirstRestaurantPanelRoute(manager)).toBe('/dashboard/home');
    expect(getRestaurantPostLoginRoute({
      ...manager,
      permissions: ['reports', 'inventory']
    })).toBe('/dashboard/reports');
    expect(getRestaurantPostLoginRoute({
      ...manager,
      panel_access: 'employee'
    })).toBe('/employee');
    expect(getFirstRestaurantPanelRoute({ permissions: [] })).toBe('/dashboard/access-denied');
  });
});
