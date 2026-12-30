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

const renderSignin = () => {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } }
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/signin']}>
        <Signin />
        <CurrentLocation />
      </MemoryRouter>
    </QueryClientProvider>
  );
};

describe('shared restaurant panel sign-in', () => {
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

  test('shows only the restaurant owner login tab', () => {
    renderSignin();

    expect(screen.getByRole('button', { name: 'Restaurant owner' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Staff / Manager' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'tabs.admin' })).not.toBeInTheDocument();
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
        'Use the Staff / Manager option to sign in with a staff account.'
      );
    });
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().token).toBeNull();
  });

});
