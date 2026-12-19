jest.mock('../api/api', () => ({
    get: jest.fn()
}));

import api from '../api/api';
import slotsService from './slotsService';

describe('slotsService reservation availability', () => {
    beforeEach(() => {
        api.get.mockReset();
    });

    it('loads selected-table availability from the authenticated restaurant slots route', async () => {
        api.get.mockResolvedValue({ data: { success: true, data: [] } });

        await slotsService.getAvailableSlots(5, '2026-12-25');

        expect(api.get).toHaveBeenCalledWith('/restaurant/restaurant_slot/generated', {
            params: { table_id: 5, date: '2026-12-25' }
        });
    });
});
