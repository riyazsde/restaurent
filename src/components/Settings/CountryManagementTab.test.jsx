import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import CountryManagementTab from './CountryManagementTab';
import { useCountries, useCreateCountry, useDeleteCountry, useUpdateCountry } from '../../hooks/queries/useAuth';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key, fallback, options) => {
    const value = fallback || key;
    return options ? value.replace('{{country}}', options.country) : value;
  } })
}));

jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn() }
}));

jest.mock('../../hooks/queries/useAuth', () => ({
  useCountries: jest.fn(),
  useCreateCountry: jest.fn(),
  useDeleteCountry: jest.fn(),
  useUpdateCountry: jest.fn()
}));

describe('CountryManagementTab', () => {
  beforeEach(() => {
    useCountries.mockReturnValue({
      data: [{ Country_id: 12, Country_name: 'India', code: 'IN', Status: true }],
      isLoading: false,
      isError: false
    });
    useCreateCountry.mockReturnValue({ mutateAsync: jest.fn().mockResolvedValue({ success: true }), isPending: false });
    useDeleteCountry.mockReturnValue({ mutateAsync: jest.fn().mockResolvedValue({ success: true }), isPending: false });
    useUpdateCountry.mockReturnValue({ mutateAsync: jest.fn().mockResolvedValue({ success: true }), isPending: false });
  });

  test('creates a country with required API fields and active status', async () => {
    const createCountry = jest.fn().mockResolvedValue({ success: true });
    useCreateCountry.mockReturnValue({ mutateAsync: createCountry, isPending: false });
    render(<CountryManagementTab />);

    fireEvent.change(screen.getByLabelText('Country name'), { target: { value: 'France' } });
    fireEvent.change(screen.getByLabelText('Country code'), { target: { value: 'fr' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add country' }));

    await waitFor(() => {
      expect(createCountry).toHaveBeenCalledWith({
        Country_name: 'France',
        code: 'FR',
        Status: true
      });
    });
  });

  test('deactivates an existing country with its API ID', async () => {
    const updateCountry = jest.fn().mockResolvedValue({ success: true });
    useUpdateCountry.mockReturnValue({ mutateAsync: updateCountry, isPending: false });
    render(<CountryManagementTab />);

    fireEvent.click(screen.getByRole('button', { name: 'Deactivate' }));

    await waitFor(() => {
      expect(updateCountry).toHaveBeenCalledWith({
        id: 12,
        Country_name: 'India',
        code: 'IN',
        Status: false
      });
    });
  });
});
