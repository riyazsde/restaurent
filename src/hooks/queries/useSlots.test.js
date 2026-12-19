import api from '../../api/api';
import { useQuery } from '@tanstack/react-query';
import { useGeneratedSlots } from './useSlots';

jest.mock('@tanstack/react-query', () => ({
    useQuery: jest.fn()
}));

jest.mock('../../api/api', () => ({
    get: jest.fn()
}));

describe('useGeneratedSlots', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('requests full generated slot availability for the selected table', async () => {
        api.get.mockResolvedValue({ data: { data: { generated_slots: [] } } });
        useGeneratedSlots(42, { includeFull: true });

        expect(useQuery).toHaveBeenCalledWith(expect.objectContaining({
            queryKey: ['restaurant-slots', 42, true],
            enabled: true
        }));

        await useQuery.mock.calls[0][0].queryFn();

        expect(api.get).toHaveBeenCalledWith('/restaurant/restaurant_slot/generated', {
            params: {
                table_id: 42,
                include_full: true
            }
        });
    });
});
