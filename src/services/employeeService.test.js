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
