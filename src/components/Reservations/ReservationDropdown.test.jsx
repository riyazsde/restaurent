import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import ReservationDropdown from './ReservationDropdown';

describe('ReservationDropdown', () => {
    it('filters options and reports the selected value', () => {
        const onChange = jest.fn();
        render(
            <ReservationDropdown
                value=""
                options={[
                    { value: '12', label: 'Patio Table', description: '12 seats' },
                    { value: '15', label: 'Window Table', description: '4 seats' }
                ]}
                onChange={onChange}
                placeholder="Select table"
                searchPlaceholder="Search tables"
                emptyMessage="No tables found"
            />
        );

        fireEvent.click(screen.getByRole('button', { name: 'Select table' }));
        fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'window' } });

        expect(screen.getByRole('option', { name: /Window Table/ })).toBeInTheDocument();
        expect(screen.queryByRole('option', { name: /Patio Table/ })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('option', { name: /Window Table/ }));

        expect(onChange).toHaveBeenCalledWith('15');
    });
});
