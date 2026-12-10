import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { planApi } from '../api/plan.api';
import { websiteApi } from '../api/website.api';
import PublicInfoPage from './PublicInfoPage';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, options) => {
      if (!options?.returnObjects) return key;
      if (key === 'publicSite.howItWorks.steps.signUp') {
        return { title: 'Account setup', description: 'Create a restaurant account.' };
      }
      if (key === 'publicSite.howItWorks.steps.uploadItems') {
        return { title: 'Menu setup', description: 'Add restaurant menu items.' };
      }
      if (key === 'publicSite.howItWorks.steps.automate') {
        return { title: 'Daily operations', description: 'Manage service with the POS.' };
      }
      return [];
    }
  })
}));

jest.mock('../api/plan.api', () => ({
  planApi: { getPublicPlans: jest.fn() }
}));
jest.mock('../api/website.api', () => ({
  websiteApi: { getPublicFeatures: jest.fn() }
}));
jest.mock('../store/authStore', () => ({
  __esModule: true,
  default: () => ({ isAuthenticated: false, userRole: null })
}));
jest.mock('../store/languageStore', () => ({
  __esModule: true,
  default: () => ({ setLanguageForAuth: jest.fn() })
}));
jest.mock('./factories/ModalFactory', () => ({ ModalFactory: () => null }));

const renderPublicPage = (initialPath) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="*" element={<PublicInfoPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
};

describe('public information pages', () => {
  beforeEach(() => {
    window.scrollTo = jest.fn();
    planApi.getPublicPlans.mockResolvedValue({ data: { data: [] } });
    websiteApi.getPublicFeatures.mockResolvedValue({ data: { data: [] } });
  });

  test('shows content for the selected route and navigates to another page', () => {
    renderPublicPage('/subscriptions');

    expect(screen.getByRole('heading', {
      level: 1,
      name: 'publicSite.infoPages.subscriptions.title'
    })).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('link', {
      name: 'publicSite.navigation.features'
    })[0]);

    expect(screen.getByRole('heading', {
      level: 1,
      name: 'publicSite.infoPages.features.title'
    })).toBeInTheDocument();
    expect(screen.getByRole('heading', {
      level: 2,
      name: 'publicSite.infoPages.features.sectionTitle'
    })).toBeInTheDocument();
  });

  test('footer About Us link opens the page at the top', () => {
    renderPublicPage('/subscriptions');

    fireEvent.click(screen.getAllByRole('link', {
      name: 'publicSite.navigation.about'
    })[0]);

    expect(screen.getByRole('heading', {
      level: 1,
      name: 'publicSite.infoPages.about.title'
    })).toBeInTheDocument();
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  });

  test('subscription page renders live plan details and currency from the public plan data', async () => {
    planApi.getPublicPlans.mockResolvedValue({
      data: {
        data: [{
          Admin_Plan_id: 42,
          PlanName: 'Restaurant Pro',
          Price: 125,
          Currency: 'EUR',
          fesility: [{ fesilityLine: 'Order and inventory tools' }]
        }]
      }
    });

    renderPublicPage('/subscriptions');

    expect(await screen.findByRole('heading', {
      name: 'Restaurant Pro'
    })).toBeInTheDocument();
    expect(screen.getByText(/EUR 125/)).toBeInTheDocument();
    expect(screen.getByText('Order and inventory tools')).toBeInTheDocument();
  });

  test('how-it-works page shows the homepage setup steps', () => {
    renderPublicPage('/how-it-works');

    expect(screen.getByText('Account setup')).toBeInTheDocument();
    expect(screen.getByText('Menu setup')).toBeInTheDocument();
    expect(screen.getByText('Daily operations')).toBeInTheDocument();
  });

  test('contact page displays business contact details and the contact action', () => {
    renderPublicPage('/contact-us');

    expect(screen.getByText('publicSite.infoPages.contact.address')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '843-496-7759' })).toHaveAttribute('href', 'tel:8434967759');
    expect(screen.getByRole('link', { name: 'info@mastershub.com' })).toHaveAttribute('href', 'mailto:info@mastershub.com');
  });
});
