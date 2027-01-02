import api from '../api/api';
import employeeService from './employeeService';

jest.mock('../api/api', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn()
  }
}));

describe('employee category API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('creates and manages restaurant role templates', async () => {
    api.get.mockResolvedValue({ data: { success: true, data: [] } });
    api.post.mockResolvedValue({ data: { success: true } });
    api.put.mockResolvedValue({ data: { success: true } });
    api.delete.mockResolvedValue({ data: { success: true } });
    const template = {
      name: 'Runner',
      description: 'Dining room runner',
      default_panel_access: 'employee',
      permission_keys: ['quick_orders', 'order_history']
    };

    await employeeService.getRestaurantRoleTemplates();
    await employeeService.getRestaurantRoleTemplates(true);
    await employeeService.createRestaurantRoleTemplate(template);
    await employeeService.updateRestaurantRoleTemplate('role/id', template);
    await employeeService.deactivateRestaurantRoleTemplate('role/id');

    expect(api.get).toHaveBeenNthCalledWith(1, '/restaurant/roles', { params: undefined });
    expect(api.get).toHaveBeenNthCalledWith(2, '/restaurant/roles', { params: { includeInactive: true } });
    expect(api.post).toHaveBeenCalledWith('/restaurant/roles', template);
    expect(api.put).toHaveBeenCalledWith('/restaurant/roles/role%2Fid', template);
    expect(api.delete).toHaveBeenCalledWith('/restaurant/roles/role%2Fid');
  });

  test('loads active categories and can include inactive categories', async () => {
    api.get.mockResolvedValue({ data: { success: true, data: [] } });

    await employeeService.getEmployeeCategories();
    await employeeService.getEmployeeCategories(true);

    expect(api.get).toHaveBeenNthCalledWith(1, '/employee/categories', { params: undefined });
    expect(api.get).toHaveBeenNthCalledWith(2, '/employee/categories', { params: { includeInactive: true } });
  });

  test('creates, edits, and deactivates categories using the category endpoints', async () => {
    api.post.mockResolvedValue({ data: { success: true } });
    api.patch.mockResolvedValue({ data: { success: true } });
    api.delete.mockResolvedValue({ data: { success: true } });
    const category = { name: 'Floor Captain', description: 'Coordinates floor service.' };

    await employeeService.createEmployeeCategory(category);
    await employeeService.updateEmployeeCategory('category/id', { active: true });
    await employeeService.deactivateEmployeeCategory('category/id');

    expect(api.post).toHaveBeenCalledWith('/employee/categories', category);
    expect(api.patch).toHaveBeenCalledWith('/employee/categories/category%2Fid', { active: true });
    expect(api.delete).toHaveBeenCalledWith('/employee/categories/category%2Fid');
  });

  test('encodes role names when loading employee lists', async () => {
    api.get.mockResolvedValue({ data: { success: true, data: [] } });

    await employeeService.getEmployeesByRole('Host/Hostess');

    expect(api.get).toHaveBeenCalledWith('/employee/role/Host%2FHostess');
  });

  test('updates employee details through the existing employee update endpoint', async () => {
    api.put.mockResolvedValue({ data: { success: true } });
    const employeeData = { Employee_id: 24, email: 'new@example.com' };

    await employeeService.updateEmployee(employeeData);

    expect(api.put).toHaveBeenCalledWith('/employee/update', employeeData);
  });

  test('resends an employee activation invitation by employee ID', async () => {
    api.post.mockResolvedValue({ data: { success: true } });

    await employeeService.resendEmployeeInvitation(45);

    expect(api.post).toHaveBeenCalledWith('/employee/45/invite');
  });
});
