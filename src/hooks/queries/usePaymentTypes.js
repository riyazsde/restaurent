import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import paymentTypeService from '../../services/paymentTypeService';
import { QUERY_KEYS } from '../../utils/queryKeys';
import useAuthStore from '../../store/authStore';
import { normalizePaymentOptionMethods } from '../../utils/paymentOptions';

const usePaymentAccountScope = () => {
    const user = useAuthStore((state) => state.user);
    return user?.Restaurant_id
        ?? user?.restaurant_id
        ?? user?.Employee_id
        ?? user?.employee_id
        ?? user?.id
        ?? user?.email
        ?? 'authenticated-session';
};

export const usePaymentTypes = () => {
    const scope = usePaymentAccountScope();
    return useQuery({
        queryKey: [QUERY_KEYS.PAYMENT_TYPES, scope],
        queryFn: async () => {
            const res = await paymentTypeService.getPaymentTypesByAuth();
            if (res && res.success !== false) {
                return res.data || [];
            }
            return [];
        },
    });
};

export const useCreatePaymentType = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (payload) => {
            const res = await paymentTypeService.createPaymentType(payload);
            if (res && res.success === false) {
                throw new Error(res.message || 'Failed to create payment type');
            }
            return res;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.PAYMENT_TYPES] });
            queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.PAYMENT_OPTIONS] });
        }
    });
};

export const useUpdatePaymentType = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ id, data }) => {
            const res = await paymentTypeService.updatePaymentType({
                ...data,
                id,
                payment_type_id: id
            });
            if (res && res.success === false) {
                throw new Error(res.message || 'Failed to update payment type');
            }
            return res;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.PAYMENT_TYPES] });
            queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.PAYMENT_OPTIONS] });
        }
    });
};

export const useDeletePaymentType = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (id) => {
            const res = await paymentTypeService.deletePaymentType(id);
            if (res && res.success === false) {
                throw new Error(res.message || 'Failed to delete payment type');
            }
            return res;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.PAYMENT_TYPES] });
            queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.PAYMENT_OPTIONS] });
        }
    });
};

export const useCreatePaymentOption = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (payload) => {
            const res = await paymentTypeService.createPaymentOption(payload);
            if (res && res.success === false) {
                throw new Error(res.message || 'Failed to create payment option');
            }
            return res;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.PAYMENT_TYPES] });
            queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.PAYMENT_OPTIONS || 'payment-options'] });
        }
    });
};

export const useUpdatePaymentOption = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ id, data }) => {
            const res = await paymentTypeService.updatePaymentOption(id, data);
            if (res && res.success === false) {
                throw new Error(res.message || 'Failed to update payment option');
            }
            return res;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.PAYMENT_TYPES] });
            queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.PAYMENT_OPTIONS || 'payment-options'] });
        }
    });
};

export const usePaymentOptionsAuth = () => {
    const scope = usePaymentAccountScope();
    return useQuery({
        queryKey: [QUERY_KEYS.PAYMENT_OPTIONS || 'payment-options', scope],
        queryFn: async () => {
            const res = await paymentTypeService.getPaymentOptionsByAuth();
            if (res && res.success !== false) {
                const data = res.data || [];
                return normalizePaymentOptionMethods(data);
            }
            return [];
        }
    });
};

