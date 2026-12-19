jest.mock('../api/api', () => ({
    get: jest.fn(),
    post: jest.fn()
}));

import api from '../api/api';
import slotsService from './slotsService';

describe('slotsService reservation availability', () => {
    beforeEach(() => {
        api.get.mockReset();
        api.post.mockReset();
    });

    it('loads selected-table availability from the authenticated restaurant slots route', async () => {
        api.get.mockResolvedValue({ data: { success: true, data: [] } });

        await slotsService.getAvailableSlots(5, '2026-12-25');

        expect(api.get).toHaveBeenCalledWith('/restaurant/restaurant_slot/generated', {
            params: { table_id: 5, date: '2026-12-25' }
        });
    });

    it('generates optional category slots through the documented endpoint', async () => {
        const payload = {
            interval_minutes: 60,
            periods: {
                morning: { from: '09:00 AM', to: '12:00 PM' },
                lunch: { from: '12:00 PM', to: '05:00 PM' },
                dinner: { from: '05:00 PM', to: '10:00 PM' }
            }
        };
        api.post.mockResolvedValue({ data: { success: true, created_count: 13 } });

        await slotsService.generateCategorySlots(payload);

        expect(api.post).toHaveBeenCalledWith(
            '/restaurant/restaurant_slot/items/generate',
            payload
        );
    });

    it('saves restaurant working hours to the store-details endpoint', async () => {
        const payload = {
            store_name: 'My Restaurant',
            address: '123 Main Street',
            email: 'restaurant@example.com',
            phone: '+1234567890',
            currency: 'XOF',
            working_days: ['Monday', 'Tuesday'],
            opening_time: '09:00 AM',
            closing_time: '10:00 PM',
            slot_duration: 60,
            Status: true
        };
        api.post.mockResolvedValue({ data: { success: true } });

        await slotsService.saveAvailability(payload);

        expect(api.post).toHaveBeenCalledWith('/restaurant/store_details/save', payload);
    });
});
