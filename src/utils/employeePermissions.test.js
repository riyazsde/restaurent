import {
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

  test('chooses the first authorized route for employee dashboard entry', () => {
    expect(getFirstEmployeeRoute({ permissions: ['Orders'] })).toBe('/employee/order-history');
    expect(getFirstEmployeeRoute({ permissions: [] })).toBe('/employee/no-access');
  });
});
