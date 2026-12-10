import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import storeService from '../../services/storeService';
import { useRenewSubscription } from './useStore';

jest.mock('../../services/storeService', () => ({
  __esModule: true,
  default: {
    renewSubscription: jest.fn()
  }
}));

describe('useRenewSubscription', () => {
  test('reuses the idempotency key when retrying a failed renewal', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } }
    });
    const invalidateQueries = jest.spyOn(queryClient, 'invalidateQueries');
    const wrapper = ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    storeService.renewSubscription
      .mockRejectedValueOnce(new Error('Payment failed'))
      .mockResolvedValueOnce({ success: true });

    const { result } = renderHook(() => useRenewSubscription(), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync({})).rejects.toThrow('Payment failed');
    });
    await act(async () => {
      await result.current.mutateAsync({});
    });

    await waitFor(() => {
      expect(storeService.renewSubscription).toHaveBeenCalledTimes(2);
    });
    expect(storeService.renewSubscription.mock.calls[0][1]).toBeTruthy();
    expect(storeService.renewSubscription.mock.calls[1][1]).toBe(storeService.renewSubscription.mock.calls[0][1]);
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ['store-subscription'] });
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ['activeSubscription'] });
  });
});
