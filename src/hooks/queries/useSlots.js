import { useQuery } from '@tanstack/react-query';
import api from '../../api/api'; 

export const useGeneratedSlots = (tableId, options = {}) => {
    const { includeFull = false, ...queryOptions } = options;

    return useQuery({
        queryKey: ['restaurant-slots', tableId, includeFull],
        queryFn: async () => {
            const res = await api.get('/restaurant/restaurant_slot/generated', {
                params: {
                    ...(tableId ? { table_id: tableId } : {}),
                    ...(includeFull ? { include_full: true } : {}),
                },
            });
            return res.data;
        },
        enabled: !!tableId,
        staleTime: 60 * 1000,
        ...queryOptions,
    });
};