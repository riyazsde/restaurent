jest.mock('../api/api', () => ({
    __esModule: true,
    default: {
        get: jest.fn()
    }
}));

import api from '../api/api';
import feedbackService from './feedbackService';

describe('feedbackService tenant scoping', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('loads feedback through the authenticated restaurant endpoint with filters', async () => {
        const response = { data: { data: { feedbacks: [] } } };
        api.get.mockResolvedValue(response);

        await expect(feedbackService.getAllFeedbacks({
            page: 2,
            limit: 25,
            search: 'service',
            from: '2026-01-01',
            to: '2026-01-31'
        })).resolves.toBe(response.data);

        expect(api.get).toHaveBeenCalledWith('/master/feedback/getbyauth', {
            params: {
                page: 2,
                limit: 25,
                search: 'service',
                from: '2026-01-01',
                to: '2026-01-31'
            }
        });
    });
});
