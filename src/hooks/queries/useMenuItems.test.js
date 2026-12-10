import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import itemsService from '../../services/itemsService';
import { useMenuItems } from './useMenuItems';

jest.mock('../../services/itemsService', () => ({
  __esModule: true,
  default: {
    getAllItems: jest.fn(),
    getItemById: jest.fn(),
    createItem: jest.fn(),
    updateItem: jest.fn(),
    deleteItem: jest.fn()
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
});
