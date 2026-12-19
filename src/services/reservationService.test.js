jest.mock('../api/api', () => ({
    __esModule: true,
    default: {
        post: jest.fn()
    }
}));

import api from '../api/api';
import reservationService from './reservationService';

describe('reservationService create endpoint', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('posts the supplied reservation payload to the restaurant create route', async () => {
        const payload = {
            Reservations_online: false,
            Customer_id: 123,
            slots: 'Dinner',
            slots_time: '7:00 PM - 8:30 PM',
            title: 'Table Booking for Ayesha',
            Floor: 1,
            Capacity_count: 4,
            people_count: 3,
            PaymentStatus: 'UnPaid',
            Table_id: 5,
            Date_time: '2026-12-25T19:00:00.000Z',
            Notes: 'Window seat',
            Status: true
        };
        api.post.mockResolvedValue({ data: { success: true } });

        await reservationService.createReservation(payload);

        expect(api.post).toHaveBeenCalledWith('/restaurant/reservations/create', payload);
    });
});
