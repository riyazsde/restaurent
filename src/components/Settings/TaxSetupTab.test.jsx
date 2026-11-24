import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import TaxSetupTab from './TaxSetupTab';

jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key, fallback) => fallback || key
    })
}));

jest.mock('../../hooks/queries/useTaxSetup', () => ({
    useTaxSetup: () => ({ data: [], isLoading: false }),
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
});
