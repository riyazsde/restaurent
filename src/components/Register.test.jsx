import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RegisterPage from './Register';
import { useCountries, useRegisterRestaurant, useSocialLogin } from '../hooks/queries/useAuth';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key, fallback) => fallback || key })
}));

jest.mock('react-toastify', () => ({
  toast: { error: jest.fn(), success: jest.fn(), info: jest.fn() }
}));

jest.mock('./LanguageSelector/LanguageSelector', () => () => null);

jest.mock('../hooks/queries/useAuth', () => ({
  useCountries: jest.fn(),
  useRegisterRestaurant: jest.fn(),
  useSocialLogin: jest.fn()
}));

describe('Register country selector', () => {
  beforeEach(() => {
    useRegisterRestaurant.mockReturnValue({ isPending: false, mutateAsync: jest.fn() });
    useSocialLogin.mockReturnValue({ isPending: false, mutateAsync: jest.fn() });
  });

  test('shows only active countries returned by the country API', () => {
    useCountries.mockReturnValue({
      data: [
        { Country_id: 1, Country_name: 'India', Status: true },
        { Country_id: 2, Country_name: 'France', Status: false }
      ],
      isLoading: false,
      isError: false
    });

    render(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('option', { name: 'India' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'France' })).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'United States' })).not.toBeInTheDocument();
  });

  test('does not substitute hardcoded countries when the API returns an empty list', () => {
    useCountries.mockReturnValue({ data: [], isLoading: false, isError: false });

    render(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>
    );

    expect(screen.queryByRole('option', { name: 'United States' })).not.toBeInTheDocument();
    expect(screen.getByText('No active countries are available. Please contact support.')).toBeInTheDocument();
  });
});
