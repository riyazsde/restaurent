import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import itemsService from '../../services/itemsService';
import addonsService from '../../services/addonsService';
import { getAddonSurcharge } from '../../components/POS/utils/posHelpers';
import { useGetItemOptionsMutation, useMenuItems } from './useMenuItems';

jest.mock('../../services/itemsService', () => ({
  __esModule: true,
  default: {
    getAllItems: jest.fn(),
    getItemById: jest.fn(),
    getItemMapVariants: jest.fn(),
    getItemMapAddons: jest.fn(),
    createItem: jest.fn(),
    updateItem: jest.fn(),
    deleteItem: jest.fn()
  }
}));

jest.mock('../../services/addonsService', () => ({
  __esModule: true,
  default: {
    getAddonById: jest.fn()
  }
}));

describe('useMenuItems item details', () => {
  test('returns persisted allergens and dietary tags from the item details API', async () => {
    const item = {
      Items_id: 101,
      Allergens: ['Milk', 'Gluten'],
      DietaryTags: ['Vegetarian']
    };
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } }
    });
    const wrapper = ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    itemsService.getAllItems.mockResolvedValue({ success: true, data: [] });
    itemsService.getItemById.mockResolvedValue({ success: true, data: item });

    const { result } = renderHook(() => useMenuItems(), { wrapper });
    let fetchedItem;
    await act(async () => {
      fetchedItem = await result.current.getMenuItemById.mutateAsync(101);
    });

    expect(itemsService.getItemById).toHaveBeenCalledWith(101);
    expect(fetchedItem).toEqual(item);
  });

  test('uses the catalog add-on price instead of the mapping-row price', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } }
    });
    const wrapper = ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    itemsService.getItemMapVariants.mockResolvedValue({ success: true, data: [] });
    itemsService.getItemMapAddons.mockResolvedValue({
      success: true,
      data: [{
        item_map_Addons_id: 4,
        Item_prices: 6780,
        item_Addons_id: 24
      }]
    });
    addonsService.getAddonById.mockResolvedValue({
      success: true,
      data: { item_Addons_id: 24, Addons: 'Extra Syrup', prices: 150 }
    });

    const { result } = renderHook(() => useGetItemOptionsMutation(), { wrapper });
    let options;
    await act(async () => {
      options = await result.current.mutateAsync(12);
    });

    expect(addonsService.getAddonById).toHaveBeenCalledWith(24);
    expect(getAddonSurcharge(options.addons[0])).toBe(150);
  });
});
