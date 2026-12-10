import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import InventoryModal from './InventoryModal';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, fallback) => fallback || key
  })
}));

jest.mock('../../../hooks/queries/usePos', () => ({
  useRestaurant: () => ({ data: { currency: 'XOF' } })
}));

const renderInventoryModal = (props = {}) => {
  const onSubmit = jest.fn();
  render(
    <InventoryModal
      isOpen
      onClose={jest.fn()}
      onSubmit={onSubmit}
      isLoading={false}
      categories={[]}
      {...props}
    />
  );
  return onSubmit;
};

describe('InventoryModal category selection', () => {
  test('submits the identifier and name of a selected existing category', () => {
    const onSubmit = renderInventoryModal({
      categories: [
        { inventory_category_id: 12, category_name: 'Produce' }
      ]
    });

    fireEvent.change(screen.getByLabelText('Category *'), { target: { value: '12' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add Ingredient' }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      category: 12,
      category_id: 12,
      category_name: 'Produce'
    }));
  });

  test('prevents submission and explains when no categories are available', () => {
    const onSubmit = renderInventoryModal();

    expect(screen.getByText('No inventory categories are available. Create a category before adding this item.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add Ingredient' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('No inventory categories are available.');
  });

  test('explains category loading errors instead of submitting an arbitrary ID', () => {
    const onSubmit = renderInventoryModal({ isCategoriesError: true });

    expect(screen.getByRole('alert')).toHaveTextContent('Could not load categories.');
    fireEvent.click(screen.getByRole('button', { name: 'Add Ingredient' }));

    expect(onSubmit).not.toHaveBeenCalled();
  });
});
