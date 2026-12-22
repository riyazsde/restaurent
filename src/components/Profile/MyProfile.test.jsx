import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useActiveSubscription, useToggleAutoRenew } from '../../hooks/queries/usePlan';
import MyProfile from './MyProfile';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key) => key,
    i18n: { language: 'en' }
  })
}));

jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn() }
}));

jest.mock('../../hooks/queries/usePlan', () => ({
  useActiveSubscription: jest.fn(),
  useToggleAutoRenew: jest.fn()
}));

jest.mock('../../store/authStore', () => ({
  __esModule: true,
  default: () => ({ user: { Name: 'Test Restaurant', email: 'owner@example.com' } })
}));

describe('MyProfile subscription controls', () => {
  const mutateAsync = jest.fn();

  const CurrentLocation = () => {
    const location = useLocation();
    return (
      <output data-testid="location">
        {JSON.stringify({ pathname: location.pathname, state: location.state })}
      </output>
    );
  };

  beforeEach(() => {
    jest.clearAllMocks();
    useActiveSubscription.mockReturnValue({
      data: {
        plan_name: 'Restaurant Plan',
        status: 'Active',
        end_date: '2027-01-15T00:00:00.000Z',
        autoRenew: true
      },
      isLoading: false,
      isError: false
    });
    useToggleAutoRenew.mockReturnValue({ mutateAsync, isPending: false });
  });

  const renderProfile = () => render(
    <MemoryRouter>
      <MyProfile />
      <CurrentLocation />
    </MemoryRouter>
  );

  test('redirects to forgot password with the profile email', () => {
    renderProfile();

    fireEvent.click(screen.getByRole('button', { name: 'resetPassword' }));

    expect(screen.getByTestId('location')).toHaveTextContent(
      JSON.stringify({ pathname: '/forget', state: { email: 'owner@example.com' } })
    );
  });

  test('turns off auto-renew through the subscription API without charging now', async () => {
    mutateAsync.mockResolvedValue({ success: true });
    renderProfile();

    fireEvent.click(screen.getByRole('switch', { name: 'subscription.autoRenew' }));

    await waitFor(() => {
      expect(mutateAsync).toHaveBeenCalledWith({ autoRenew: false });
    });
    expect(toast.success).toHaveBeenCalledWith('subscription.autoRenewDisabled');
    expect(screen.getByText('subscription.autoRenewBillingNote')).toBeInTheDocument();
  });

  test('asks the owner to add a Stripe card when the backend requires a saved card', async () => {
    mutateAsync.mockRejectedValue({
      response: { data: { code: 'PAYMENT_METHOD_REQUIRED' } }
    });
    renderProfile();

    fireEvent.click(screen.getByRole('switch', { name: 'subscription.autoRenew' }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('subscription.savedCardRequired');
    });
  });

  test('does not show a hard-coded renewal date when the API has no date', () => {
    useActiveSubscription.mockReturnValue({
      data: { status: 'Active', autoRenew: false },
      isLoading: false,
      isError: false
    });
    renderProfile();

    expect(screen.getByText('subscription.notAvailable')).toBeInTheDocument();
    expect(screen.getByText('subscription.expiresOn')).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'subscription.autoRenew' })).toHaveAttribute('aria-checked', 'false');
  });

  test('shows the renewal date label when auto-renew is enabled', () => {
    renderProfile();

    expect(screen.getByText('subscription.renewsOn')).toBeInTheDocument();
  });
});
