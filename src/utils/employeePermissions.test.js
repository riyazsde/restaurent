import {
  getEmployeePostLoginRoute,
  getFirstEmployeeRoute,
  hasEmployeePermission,
  normalizeEmployeePermissions
} from './employeePermissions';

describe('employee permissions', () => {
  test('normalizes arrays and serialized permission lists', () => {
    expect(normalizeEmployeePermissions([' POS ', 'Orders'])).toEqual(['pos', 'orders']);
    expect(normalizeEmployeePermissions('["POS","Kitchen"]')).toEqual(['pos', 'kitchen']);
    expect(normalizeEmployeePermissions('POS, Orders')).toEqual(['pos', 'orders']);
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
});
