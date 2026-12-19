import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PosTablePicker from './PosTablePicker';

jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key, options) => (
            typeof options === 'string'
                ? options
                : options?.defaultValue || key
        )
    })
}));

const renderPicker = (tables = []) => render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <PosTablePicker
            tables={tables}
            floors={[]}
            value={null}
            onChange={jest.fn()}
        />
    </MemoryRouter>
);

describe('PosTablePicker empty state', () => {
    it('links to Floor Plan when there are no available tables', () => {
        renderPicker();
        fireEvent.click(screen.getByRole('button', { name: 'Select Table' }));

        expect(screen.getByText('No available tables to select.')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Open Floor Plan' })).toHaveAttribute(
            'href',
            '/dashboard/floorplan'
        );
    });

    it('shows the search empty state when tables do not match the query', () => {
        renderPicker([{ Table_id: 1, 'Table-name': 'Patio' }]);

        fireEvent.click(screen.getByRole('button', { name: 'Select Table' }));
        fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'window' } });

        expect(screen.getByText('No tables match your search')).toBeInTheDocument();
        expect(screen.queryByRole('link', { name: 'Open Floor Plan' })).not.toBeInTheDocument();
    });
});
