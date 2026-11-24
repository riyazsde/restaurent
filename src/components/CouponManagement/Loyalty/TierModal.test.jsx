import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import TierModal from './TierModal';

jest.mock('../../../hooks/queries/usePos', () => ({
    useRestaurant: () => ({ data: { currency: 'XOF' } })
}));

jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key, options) => options?.defaultValue || options || key
    })
}));

describe('TierModal validation', () => {
    it('shows field errors and prevents submitting negative thresholds and multipliers', () => {
        const onSubmit = jest.fn();
        render(
            <TierModal
                isOpen
                onClose={jest.fn()}
                onSubmit={onSubmit}
            />
        );

        const [threshold, multiplier] = screen.getAllByRole('textbox').slice(1, 3);
        const addButton = screen.getByRole('button', { name: /add|ajouter/i });

        fireEvent.change(threshold, { target: { value: '-100' } });
        fireEvent.change(multiplier, { target: { value: '-2' } });

        expect(threshold).toHaveAttribute('aria-invalid', 'true');
        expect(multiplier).toHaveAttribute('aria-invalid', 'true');
        expect(screen.getAllByRole('alert')).toHaveLength(2);
        expect(addButton).toBeDisabled();
        expect(onSubmit).not.toHaveBeenCalled();
    });

    it('enables submission after both numeric values are corrected', () => {
        render(
            <TierModal
                isOpen
                onClose={jest.fn()}
                onSubmit={jest.fn()}
            />
        );

        const [threshold, multiplier] = screen.getAllByRole('textbox').slice(1, 3);
        fireEvent.change(threshold, { target: { value: '0' } });
        fireEvent.change(multiplier, { target: { value: '1.75X' } });

        expect(screen.getByRole('button', { name: /add|ajouter/i })).toBeEnabled();
    });
});
