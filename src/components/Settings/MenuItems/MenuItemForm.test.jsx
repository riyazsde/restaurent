import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import MenuItemForm from './MenuItemForm';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, fallback) => fallback || key
  })
}));

jest.mock('../../../hooks/queries/usePos', () => ({
  useRestaurant: () => ({ data: { currency: 'XOF' } })
}));

jest.mock('../../../hooks/queries/useTaxSetup', () => ({
  useTaxSetup: () => ({ data: [] })
}));

jest.mock('../../../hooks/queries/useStore', () => ({
  useUploadStoreImage: () => ({ mutateAsync: jest.fn(), isPending: false })
}));

const renderMenuItemForm = (overrides = {}) => {
  const props = {
    formData: { itemName: '', itemPrice: '', price: '', itemsTypesId: '', taxId: 'none' },
    setFormData: jest.fn(),
    editingItem: null,
    isLoading: false,
    isLoadingMappedItems: false,
    showVariants: false,
    setShowVariants: jest.fn(),
    showAddons: false,
    setShowAddons: jest.fn(),
    availableVariants: [],
    availableAddons: [],
    availableCategories: [],
    selectedVariants: [],
    selectedAddons: [],
    handleToggleVariant: jest.fn(),
    handleEditVariant: jest.fn(),
    handleManageVariant: jest.fn(),
    handleToggleAddon: jest.fn(),
    handleEditAddon: jest.fn(),
    handleDeleteAddon: jest.fn(),
    setShowVariantModal: jest.fn(),
    setShowAddonModal: jest.fn(),
    handleSave: jest.fn(),
    ...overrides
  };
  render(<MenuItemForm {...props} />);
  return props;
};

describe('MenuItemForm category setup', () => {
  test('shows an explanation and category-management action when no active category exists', () => {
    const onManageCategories = jest.fn();
    renderMenuItemForm({ onManageCategories });

    expect(screen.getByRole('status')).toHaveTextContent(
      'No active categories found. Create a category before saving this menu item.'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Create a category' }));
    expect(onManageCategories).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  test('includes active categories even when the API omits the Status field', () => {
    renderMenuItemForm({
      availableCategories: [
        { id: 17, Name: 'Coffee' },
        { Items_types_id: 18, Name: 'Hidden', Status: false }
      ]
    });

    expect(screen.getByRole('option', { name: 'Coffee' })).toHaveValue('17');
    expect(screen.queryByRole('option', { name: 'Hidden' })).not.toBeInTheDocument();
  });

  test('shows a retry action when category loading fails', () => {
    const onRetryCategories = jest.fn();
    renderMenuItemForm({
      isCategoriesError: true,
      onRetryCategories
    });

    fireEvent.click(screen.getByRole('button', { name: 'Retry loading categories' }));
    expect(onRetryCategories).toHaveBeenCalledTimes(1);
  });
});

describe('MenuItemForm product details', () => {
  test('allows entering product code and preparation time', () => {
    const utils = renderMenuItemForm({
      availableCategories: [{ id: 17, Name: 'Coffee' }]
    });

    fireEvent.change(screen.getByLabelText('Product Code / SKU'), {
      target: { value: 'COF-001' }
    });
    fireEvent.change(screen.getByLabelText('Preparation Time (min)'), {
      target: { value: '12' }
    });

    const updates = utils.setFormData.mock.calls
      .map(([update]) => typeof update === 'function' ? update({ itemCode: '', prepTime: '' }) : update)
      .filter(Boolean);
    expect(updates).toContainEqual(expect.objectContaining({ itemCode: 'COF-001' }));
    expect(updates).toContainEqual(expect.objectContaining({ prepTime: '12' }));
  });

  test('adds custom allergens and dietary tags to the item form state', () => {
    const utils = renderMenuItemForm();

    fireEvent.click(screen.getByRole('button', { name: '+ Add allergen' }));
    fireEvent.change(screen.getByLabelText('New allergen'), {
      target: { value: 'Sesame' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add', exact: true }));

    fireEvent.click(screen.getByRole('button', { name: '+ Add dietary tag' }));
    fireEvent.change(screen.getByLabelText('New dietary tag'), {
      target: { value: 'Low Sodium' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add', exact: true }));

    const stateUpdates = utils.setFormData.mock.calls
      .map(([update]) => typeof update === 'function'
        ? update({ allergens: [], dietaryTags: [] })
        : update);
    expect(stateUpdates).toContainEqual(expect.objectContaining({ allergens: ['Sesame'] }));
    expect(stateUpdates).toContainEqual(expect.objectContaining({ dietaryTags: ['Low Sodium'] }));
  });
});
