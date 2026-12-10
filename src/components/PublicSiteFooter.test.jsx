import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PublicSiteFooter from './PublicSiteFooter';
import newsletterService from '../services/newsletterService';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key) => key })
}));

jest.mock('../services/newsletterService', () => ({
  __esModule: true,
  default: { subscribe: jest.fn() }
}));

describe('PublicSiteFooter newsletter form', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('shows subscribed state only after the API succeeds', async () => {
    newsletterService.subscribe.mockResolvedValue({ success: true });

    render(
      <MemoryRouter>
        <PublicSiteFooter onContact={jest.fn()} />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByRole('textbox', { name: 'publicSite.footer.emailLabel' }), {
      target: { value: ' person@example.com ' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'publicSite.footer.signMeUp' }));

    await waitFor(() => expect(newsletterService.subscribe).toHaveBeenCalledWith('person@example.com'));
    expect(await screen.findByText('publicSite.footer.subscribed')).toBeInTheDocument();
  });

  test('keeps the form open and displays an API error when subscription fails', async () => {
    newsletterService.subscribe.mockRejectedValue({
      response: { data: { message: 'Subscription failed' } }
    });

    render(
      <MemoryRouter>
        <PublicSiteFooter onContact={jest.fn()} />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByRole('textbox', { name: 'publicSite.footer.emailLabel' }), {
      target: { value: 'person@example.com' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'publicSite.footer.signMeUp' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Subscription failed');
    expect(screen.getByRole('textbox', { name: 'publicSite.footer.emailLabel' })).toBeInTheDocument();
  });
});
