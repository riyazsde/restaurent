import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import Signin from './Signin';
import authService from '../services/authService';
import useAuthStore from '../store/authStore';

const mockToast = { success: jest.fn(), error: jest.fn() };

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key, fallback) => fallback || key })
}));

jest.mock('../hooks/useTranslatedToast', () => () => mockToast);
jest.mock('./LanguageSelector/LanguageSelector', () => () => <div />);
jest.mock('../services/authService', () => ({
  __esModule: true,
  default: {
    login: jest.fn(),
    verifyEmployeeOTP: jest.fn(),
    resendEmployeeOTP: jest.fn()
  }
}));
jest.mock('../store/languageStore', () => ({
  __esModule: true,
  default: () => ({
    setLanguageFromLogin: jest.fn(),
    initLanguage: jest.fn()
  })
}));

const CurrentLocation = () => {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}</output>;
};

const renderSignin = (role = 'Restaurant', path = '/signin') => {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } }
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Signin role={role} />
        <CurrentLocation />
      </MemoryRouter>
    </QueryClientProvider>
  );
};

describe('role-specific panel sign-in', () => {
  beforeEach(() => {
    useAuthStore.setState({
      user: null,
      token: null,
      userRole: null,
      isAuthenticated: false,
      isLoading: false,
      error: null
    });
    authService.login.mockReset();
    authService.verifyEmployeeOTP.mockReset();
    authService.resendEmployeeOTP.mockReset();
    mockToast.success.mockReset();
    mockToast.error.mockReset();
  });

  test('accepts an owner only when the restaurant role is returned', async () => {
    authService.login.mockResolvedValue({
      success: true,
      data: {
        user: { Role_id: { role_name: 'Restaurant' } },
        token: 'owner-token'
      }
    });
    renderSignin();

    expect(screen.queryByRole('button', { name: 'Staff / Manager' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Admin' })).not.toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('login.email...'), {
      target: { value: 'owner@example.com' }
    });
    fireEvent.change(screen.getByPlaceholderText('login.password...'), {
      target: { value: 'password' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'login.signInButton' }));

    await waitFor(() => {
      expect(screen.getByTestId('location')).toHaveTextContent('/dashboard/home');
    });
    expect(useAuthStore.getState().userRole).toBe('Restaurant');
    expect(useAuthStore.getState().token).toBe('owner-token');
  });

  test('does not authenticate a staff account through owner sign-in', async () => {
    authService.login.mockResolvedValue({
      success: true,
      data: {
        user: { account_type: 'employee', Role_id: { role_name: 'Manager' } },
        token: 'wrong-token'
      }
    });
    renderSignin();

    fireEvent.change(screen.getByPlaceholderText('login.email...'), {
      target: { value: 'manager@example.com' }
    });
    fireEvent.change(screen.getByPlaceholderText('login.password...'), {
      target: { value: 'password' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'login.signInButton' }));

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith(
        'Use the staff sign-in page to sign in with a staff account.'
      );
    });
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().token).toBeNull();
  });

  test('requires OTP and restaurant panel access before staff enters permitted pages', async () => {
    authService.login.mockResolvedValue({
      success: true,
      data: { challenge_id: 'challenge-1' }
    });
    authService.verifyEmployeeOTP.mockResolvedValue({
      success: true,
      data: {
        user: {
          account_type: 'employee',
          panel_access: 'both',
          permissions: ['reports']
        },
        token: 'staff-token'
      }
    });
    renderSignin('Employee', '/staff/signin');
    fireEvent.change(screen.getByPlaceholderText('Staff email or login code...'), {
      target: { value: 'staff-code' }
    });
    fireEvent.change(screen.getByPlaceholderText('login.password...'), {
      target: { value: 'password' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'login.signInButton' }));
    await waitFor(() => {
      expect(authService.login).toHaveBeenCalledWith(
        expect.objectContaining({ role: 'Employee' }),
        'Employee'
      );
    });
    fireEvent.change(await screen.findByPlaceholderText('Enter 8-digit OTP'), {
      target: { value: '12345678' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'Verify & Sign In' }));

    await waitFor(() => {
      expect(screen.getByTestId('location')).toHaveTextContent('/dashboard/reports');
    });
    expect(authService.verifyEmployeeOTP).toHaveBeenCalledWith({
      challenge_id: 'challenge-1',
      otp: '12345678'
    });
    expect(useAuthStore.getState().userRole).toBe('Employee');
    expect(useAuthStore.getState().token).toBe('staff-token');
  });

  test('does not authenticate staff without restaurant or both panel access', async () => {
    authService.login.mockResolvedValue({
      success: true,
      data: { challenge_id: 'challenge-2' }
    });
    authService.verifyEmployeeOTP.mockResolvedValue({
      success: true,
      data: {
        user: { account_type: 'employee', panel_access: 'employee', permissions: ['quick_orders'] },
        token: 'employee-token'
      }
    });
    renderSignin('Employee', '/staff/signin');
    fireEvent.change(screen.getByPlaceholderText('Staff email or login code...'), {
      target: { value: 'employee-code' }
    });
    fireEvent.change(screen.getByPlaceholderText('login.password...'), {
      target: { value: 'password' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'login.signInButton' }));
    fireEvent.change(await screen.findByPlaceholderText('Enter 8-digit OTP'), {
      target: { value: '12345678' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'Verify & Sign In' }));

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith(
        'This account does not have access to the restaurant panel.'
      );
    });
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().token).toBeNull();
    expect(screen.getByTestId('location')).toHaveTextContent('/staff/signin');
  });

  test('shows an admin identifier on the separate admin sign-in screen', () => {
    renderSignin('Admin', '/admin/signin');

    expect(screen.getByPlaceholderText('Admin ID...')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Staff / Manager' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Admin' })).not.toBeInTheDocument();
  });
});
