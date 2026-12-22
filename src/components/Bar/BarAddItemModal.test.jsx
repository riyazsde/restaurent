import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import BarAddItemModal from './BarAddItemModal';
import itemTypesService from '../../services/itemTypesService';
import itemsService from '../../services/itemsService';

jest.mock('@tanstack/react-query', () => ({
    useQueryClient: () => ({ invalidateQueries: jest.fn().mockResolvedValue(undefined) })
}));

jest.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key, fallback) => fallback || key })
}));

jest.mock('react-toastify', () => ({
    toast: { success: jest.fn(), error: jest.fn() }
}));

jest.mock('../../hooks/queries/useTaxSetup', () => ({
    useTaxSetup: () => ({ data: [] })
}));

jest.mock('../../services/itemsService', () => ({
    __esModule: true,
    default: { createItem: jest.fn() }
}));

jest.mock('../../services/itemTypesService', () => ({
    __esModule: true,
    default: { createItemType: jest.fn() }
}));

describe('BarAddItemModal', () => {
    beforeEach(() => {
        itemTypesService.createItemType.mockResolvedValue({
            success: true,
            data: { Items_types_id: 44, Name: 'Bar Drinks', category_type: 'Drink', Status: true }
        });
    });

    it('sends a valid emoji when creating a Drink category', async () => {
        render(<BarAddItemModal isOpen onClose={jest.fn()} />);

        fireEvent.click(screen.getByRole('button', { name: 'Create Drink category' }));
        fireEvent.change(screen.getByLabelText('Category name'), { target: { value: 'Bar Drinks' } });
        fireEvent.click(screen.getByRole('button', { name: 'Create category' }));

        await waitFor(() => {
            expect(itemTypesService.createItemType).toHaveBeenCalledWith({
                emozi: '🍸',
                Name: 'Bar Drinks',
                details: '',
                category_type: 'Drink',
                Status: true
            });
        });
    });

    it('sends the selected category emoji with the new item payload', async () => {
        itemsService.createItem.mockResolvedValue({ success: true });
        render(
            <BarAddItemModal
                isOpen
                onClose={jest.fn()}
                categories={[{
                    Items_types_id: 57,
                    Name: 'Beer',
                    category_type: 'Drink',
                    Status: true,
                    emozi: '🍺'
                }]}
            />
        );

        fireEvent.change(screen.getByLabelText(/Item name/), { target: { value: 'Draft beer' } });
        fireEvent.change(screen.getByLabelText(/Sale price/), { target: { value: '500' } });
        fireEvent.click(screen.getByRole('button', { name: 'Add item' }));

        await waitFor(() => {
            expect(itemsService.createItem).toHaveBeenCalledWith(expect.objectContaining({
                Title: 'Draft beer',
                Items_types_id: 57,
                Emozi: '🍺'
            }));
        });
    });
});
