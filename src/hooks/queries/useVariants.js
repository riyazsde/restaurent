import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import variantsService from '../../services/variantsService';
import { toast } from 'react-toastify';

export const QUERY_KEYS = {
    VARIANTS: 'VARIANTS',
};

export const useVariants = () => {
    const queryClient = useQueryClient();
    const { t } = useTranslation('settings');

    const getVariants = useQuery({
        queryKey: [QUERY_KEYS.VARIANTS],
        queryFn: async () => {
            const res = await variantsService.getAllVariants();
            if (res.success === false) throw new Error(res.message || 'Failed to fetch variants');
            return (res.success !== undefined ? res.data : res) || [];
        }
    });

    const createVariant = useMutation({
        mutationFn: async (data) => {
            const res = await variantsService.createVariant(data);
            if (res.success === false) throw new Error(res.message || 'Failed to create variant');
            return res.data || res;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.VARIANTS] });
            toast.success(t('menuItems.messages.variantCreated'));
        },
        onError: (error) => {
            toast.error(error.message);
        }
    });

    const getVariantById = useMutation({
        mutationFn: async (id) => {
            const res = await variantsService.getVariantById(id);
            if (res.success === false) throw new Error(res.message || 'Failed to fetch variant');
            return res.data || res;
        }
    });

    const updateVariant = useMutation({
        mutationFn: async (data) => {
            const res = await variantsService.updateVariant(data);
            if (res.success === false) throw new Error(res.message || 'Failed to update variant');
            return res.data || res;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.VARIANTS] });
            toast.success(t('menuItems.messages.variantUpdated'));
        },
        onError: (error) => {
            toast.error(error.message);
        }
    });

    const deleteVariant = useMutation({
        mutationFn: async (id) => {
            const res = await variantsService.deleteVariant(id);
            if (res.success === false) throw new Error(res.message || 'Failed to delete variant');
            return res;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.VARIANTS] });
            toast.success(t('menuItems.messages.variantDeleted'));
        },
        onError: (error) => {
            toast.error(error.message);
        }
    });

    const deleteVariantMapping = useMutation({
        mutationFn: async (id) => {
            const res = await variantsService.deleteVariantMapping(id);
            if (res.success === false) throw new Error(res.message || 'Failed to remove variant from menu item');
            return res;
        }
    });

    const mapVariantToItem = useMutation({
        mutationFn: async (mapData) => {
            const res = await variantsService.mapVariantToItem(mapData);
            if (res.success === false) throw new Error(res.message || 'Failed to map variant');
            return res.data || res;
        }
    });

    const getMappedVariantsMutation = useMutation({
        mutationFn: async (itemId) => {
            const res = await variantsService.getMappedVariantsByItemId(itemId);
            if (res.success === false) throw new Error(res.message || 'Failed to fetch variant assignments');
            return res.success !== undefined ? res.data : res;
        }
    });

    return {
        getVariants,
        getVariantById,
        createVariant,
        updateVariant,
        deleteVariant,
        deleteVariantMapping,
        mapVariantToItem,
        getMappedVariantsMutation
    };
};

export const useMappedVariants = (itemId, options = {}) => {
    return useQuery({
        queryKey: [QUERY_KEYS.VARIANTS, 'mapped', itemId],
        queryFn: async () => {
            if (!itemId) return [];
            const res = await variantsService.getMappedVariantsByItemId(itemId);
            return res.success !== undefined ? res.data : res;
        },
        enabled: Boolean(itemId),
        ...options
    });
};

export const useMapVariantToItem = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (mapData) => {
            const res = await variantsService.mapVariantToItem(mapData);
            if (res.success === false) throw new Error(res.message || 'Failed to map variant');
            return res.data || res;
        },
        onSuccess: (_, variables) => {
            if (variables?.item_id) {
                queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.VARIANTS, 'mapped', variables.item_id] });
            }
        }
    });
};

