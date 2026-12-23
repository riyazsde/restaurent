import api from '../api/api';
import authService from './authService';

jest.mock('../api/api', () => ({
  __esModule: true,
  default: { post: jest.fn() }
}));

describe('AuthService panel sign-in endpoints', () => {
  beforeEach(() => {
    api.post.mockReset();
    api.post.mockResolvedValue({ data: { success: true } });
  });

  test('uses the restaurant-owner login endpoint with an email', async () => {
    const credentials = {
      email: 'owner@example.com',
      password: 'pass',
      rememberMe: true
    };

    await authService.login(credentials, 'Restaurant');

    expect(api.post).toHaveBeenCalledWith('/user/login-restaurant', {
      email: credentials.email,
      password: credentials.password,
      rememberMe: true
    });
  });

  test('uses employee login and OTP verification for staff and managers', async () => {
    const credentials = {
      email: 'staff-login',
      password: 'pass',
      rememberMe: false
    };

    await authService.login(credentials, 'Employee');
    await authService.verifyEmployeeOTP({ challenge_id: 'challenge-1', otp: '12345678' });

    expect(api.post).toHaveBeenNthCalledWith(1, '/user/login-employee', {
      employee_login_code: credentials.email,
      password: credentials.password,
      rememberMe: false
    });
    expect(api.post).toHaveBeenNthCalledWith(2, '/user/login-employee/verify-otp', {
      challenge_id: 'challenge-1',
      otp: '12345678'
    });
  });
});
