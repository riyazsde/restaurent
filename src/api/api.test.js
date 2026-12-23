import axios from 'axios';
import './api';
import useAuthStore from '../store/authStore';

let mockApi;

jest.mock('axios', () => {
  const instance = jest.fn();
  instance.get = jest.fn();
  instance.interceptors = {
    request: { use: jest.fn() },
    response: { use: jest.fn() }
  };
  const axiosFactory = jest.fn();
  axiosFactory.create = jest.fn(() => instance);
  axiosFactory.post = jest.fn();
  return { __esModule: true, default: axiosFactory };
});

jest.mock('../store/authStore', () => ({
  __esModule: true,
  default: { getState: jest.fn() }
}));

describe('API employee access refresh', () => {
  let onResponseError;

  beforeAll(() => {
    mockApi = axios.create.mock.results[0].value;
    onResponseError = mockApi.interceptors.response.use.mock.calls[0][1];
  });

  beforeEach(() => {
    mockApi.mockReset();
    mockApi.get.mockReset();
  });

  test('refreshes staff permissions and retries a forbidden restaurant request once', async () => {
    const updatedUser = {
      account_type: 'employee',
      panel_access: 'restaurant',
      permissions: ['dashboard', 'reports']
    };
    const updateUser = jest.fn();
    useAuthStore.getState.mockReturnValue({
      user: { account_type: 'employee', permissions: ['dashboard'] },
      userRole: 'Employee',
      updateUser
    });
    mockApi.get.mockResolvedValue({
      data: { success: true, data: { user: updatedUser } }
    });
    const retriedResponse = { data: { success: true } };
    mockApi.mockResolvedValue(retriedResponse);
    const originalRequest = { headers: {} };

    const response = await onResponseError({
      config: originalRequest,
      response: { status: 403 }
    });

    expect(mockApi.get).toHaveBeenCalledWith('/employee/me', {
      skipEmployeeProfileRefresh: true
    });
    expect(updateUser).toHaveBeenCalledWith(updatedUser);
    expect(originalRequest._employeeProfileRefreshRetry).toBe(true);
    expect(mockApi).toHaveBeenCalledWith(originalRequest);
    expect(response).toBe(retriedResponse);
  });
});
