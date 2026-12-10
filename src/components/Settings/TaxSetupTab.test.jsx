import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import TaxSetupTab from './TaxSetupTab';
import { useTaxSetup } from '../../hooks/queries/useTaxSetup';

jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key, fallback) => fallback || key
    })
}));

jest.mock('../../hooks/queries/useTaxSetup', () => ({
    useTaxSetup: jest.fn(),
    useCreateTax: () => ({ mutateAsync: jest.fn(), isPending: false }),
    useUpdateTax: () => ({ mutateAsync: jest.fn(), isPending: false }),
    useDeleteTax: () => ({ mutateAsync: jest.fn(), isPending: false })
}));

jest.mock('../../hooks/queries/useStore', () => ({
    useServiceCharge: () => ({ data: null }),
    useUpdateServiceCharge: () => ({ mutateAsync: jest.fn(), isPending: false })
}));

jest.mock('./SettingsSkeletons', () => ({
    SettingsTableSkeleton: () => <div>Loading</div>
}));

jest.mock('react-toastify', () => ({
    toast: { success: jest.fn(), error: jest.fn() }
}));

describe('TaxSetupTab accessibility', () => {
    beforeEach(() => {
        useTaxSetup.mockReturnValue({ data: [], isLoading: false, isError: false });
    });

    it('labels the new-tax dialog, dismisses with Escape, and restores focus to its opener', () => {
        render(<TaxSetupTab />);
        const openButton = screen.getByRole('button', { name: '+ New' });

        fireEvent.click(openButton);

        const dialog = screen.getByRole('dialog', { name: 'New Tax Setup' });
        expect(screen.getByRole('button', { name: 'Close tax setup dialog' })).toBeInTheDocument();

        fireEvent.keyDown(document, { key: 'Escape' });

        expect(dialog).not.toBeInTheDocument();
        expect(openButton).toHaveFocus();
    });

    it('does not show sample taxes when the authenticated tax list is empty', () => {
        render(<TaxSetupTab />);

        expect(screen.getByText('No tax data found. Add a tax to get started.')).toBeInTheDocument();
        expect(screen.queryByText('Gst')).not.toBeInTheDocument();
    });

    it('opens the tax form from the empty-state Add Tax action', () => {
        render(<TaxSetupTab />);

        fireEvent.click(screen.getByRole('button', { name: 'Add Tax' }));

        expect(screen.getByRole('dialog', { name: 'New Tax Setup' })).toBeInTheDocument();
    });

    it('renders all tax records returned for the signed-in restaurant', () => {
        useTaxSetup.mockReturnValue({
            data: [
                { Tax_setup_id: 1, title: 'VAT', rate: 8, type: 'Inclusive' },
                { Tax_setup_id: 2, title: 'GST', rate: 5, type: 'Exclusive' },
                { Tax_setup_id: 3, title: 'Service', rate: 10, type: 'Fixed' },
                { Tax_setup_id: 4, title: 'Local', rate: 2, type: 'Percentage' }
            ],
            isLoading: false,
            isError: false
        });

        render(<TaxSetupTab />);

        expect(screen.getByText('VAT')).toBeInTheDocument();
        expect(screen.getByText('GST')).toBeInTheDocument();
        expect(screen.getByText('Service')).toBeInTheDocument();
        expect(screen.getByText('Local')).toBeInTheDocument();
    });

    it('keeps fetch errors visible and lets the user open the tax form', () => {
        useTaxSetup.mockReturnValue({ data: [], isLoading: false, isError: true });

        render(<TaxSetupTab />);

        expect(screen.getByRole('alert')).toHaveTextContent('Failed to fetch tax data');
        fireEvent.click(screen.getByRole('button', { name: 'Add Tax' }));

        expect(screen.getByRole('dialog', { name: 'New Tax Setup' })).toBeInTheDocument();
    });
});
