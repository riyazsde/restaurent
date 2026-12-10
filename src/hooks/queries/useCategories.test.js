import React from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import itemTypesService from '../../services/itemTypesService';
import { useCategories } from './useCategories';

jest.mock('../../services/itemTypesService', () => ({
  __esModule: true,
  default: { getAllItemTypes: jest.fn() }
}));

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  return ({ children }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

describe('useCategories list query', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('treats a new account with no categories as an empty list', async () => {
    itemTypesService.getAllItemTypes.mockResolvedValue({
      success: false,
      message: 'Categories not found for current user'
    });

    const { result } = renderHook(() => useCategories().getCategories, { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isFetched).toBe(true));

    expect(result.current.data).toEqual([]);
    expect(result.current.isError).toBe(false);
  });

  test('keeps unexpected category API failures visible', async () => {
    itemTypesService.getAllItemTypes.mockResolvedValue({
      success: false,
      message: 'Service unavailable'
    });

    const { result } = renderHook(() => useCategories().getCategories, { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.error.message).toBe('Service unavailable');
  });
});
