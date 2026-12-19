jest.mock('../api/api', () => ({
    __esModule: true,
    default: {
        get: jest.fn(),
        post: jest.fn()
    }
}));

import api from '../api/api';
import reservationService from './reservationService';

describe('reservationService create endpoint', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('reservationService table capacity endpoint', () => {
        beforeEach(() => {
            jest.clearAllMocks();
        });

        it('checks remaining table capacity for the exact date and slot', async () => {
            api.get.mockResolvedValue({
                data: {
                    success: true,
                    data: { table_id: 602, remaining_capacity: 2, is_full: false }
                }
            });

            await reservationService.getTableUserCount(602, '2026-12-20', '11:00 AM - 12:00 PM');

            expect(api.get).toHaveBeenCalledWith('/restaurant/reservations/table-user-count/602', {
                params: {
                    date: '2026-12-20',
                    slots_time: '11:00 AM - 12:00 PM'
                }
            });
        });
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
