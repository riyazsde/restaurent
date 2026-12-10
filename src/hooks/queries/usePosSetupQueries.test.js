import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import kitchenService from '../../services/kitchenService';
import floorService from '../../services/floorService';
import customerService from '../../services/customerService';
import { useKitchenStations } from './useKitchen';
import { useFloors } from './useFloorPlan';
import { useCustomers } from './useCustomers';

jest.mock('../../services/kitchenService', () => ({
  __esModule: true,
  default: { getKitchenByAuth: jest.fn() }
}));

jest.mock('../../services/floorService', () => ({
  __esModule: true,
  default: { getFloorsByAuth: jest.fn() }
}));

jest.mock('../../services/floorMapService', () => ({
  __esModule: true,
  default: {}
}));

jest.mock('../../services/posService', () => ({
  __esModule: true,
  default: {}
}));

jest.mock('../../services/customerService', () => ({
  __esModule: true,
  default: { getAllCustomerByAuth: jest.fn() }
}));

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  return ({ children }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

describe('POS setup list queries', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test.each([
    ['kitchen stations', kitchenService.getKitchenByAuth, useKitchenStations, 'Kitchens not found for current user'],
    ['floors', floorService.getFloorsByAuth, useFloors, 'Floor not found for current user'],
    ['customers', customerService.getAllCustomerByAuth, useCustomers, 'Customer not found for current user']
  ])('treats a missing %s list as empty setup data', async (_name, serviceCall, queryHook, message) => {
    serviceCall.mockResolvedValue({ success: false, message });
    const { result } = renderHook(() => queryHook(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isFetched).toBe(true));

    expect(result.current.data).toEqual([]);
    expect(result.current.isError).toBe(false);
  });

  test.each([
    ['kitchen stations', kitchenService.getKitchenByAuth, useKitchenStations],
    ['floors', floorService.getFloorsByAuth, useFloors],
    ['customers', customerService.getAllCustomerByAuth, useCustomers]
  ])('keeps real %s API errors visible for retry and guidance', async (_name, serviceCall, queryHook) => {
    serviceCall.mockRejectedValue({ status: 503, message: 'Service unavailable' });
    const { result } = renderHook(() => queryHook(), { wrapper: createWrapper() });

    await act(async () => {
      await waitFor(() => expect(result.current.isError).toBe(true));
    });

    expect(result.current.error.message).toBe('Service unavailable');
  });
});
