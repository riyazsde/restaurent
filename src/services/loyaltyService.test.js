import api from '../api/api';
import loyaltyService from './loyaltyService';

jest.mock('../api/api', () => ({
    __esModule: true,
    default: {
        get: jest.fn(),
        post: jest.fn(),
        put: jest.fn(),
        delete: jest.fn()
    }
}));

describe('loyalty tier persistence validation', () => {
    beforeEach(() => {
        localStorage.clear();
        jest.clearAllMocks();
    });

    it('rejects invalid new tiers before local or API persistence', async () => {
        await expect(loyaltyService.createTier({
            tier: 'QA',
            threshold: '-100',
            multiplier: '-2'
        })).rejects.toMatchObject({
            fieldErrors: {
                threshold: 'invalid',
                multiplier: 'invalid'
            }
        });

        expect(localStorage.getItem('loyalty_tiers_data')).toBeNull();
        expect(api.post).not.toHaveBeenCalled();
    });

    it('rejects invalid edits without changing the saved tier', async () => {
        const existingTier = {
            id: 1,
            tier: 'Gold',
            threshold: '500 XOF+',
            multiplier: '1.5X'
        };
        localStorage.setItem('loyalty_tiers_data', JSON.stringify([existingTier]));

        await expect(loyaltyService.updateTier({
            ...existingTier,
            threshold: '-100',
            multiplier: '-2'
        })).rejects.toThrow();

        expect(JSON.parse(localStorage.getItem('loyalty_tiers_data'))).toEqual([existingTier]);
        expect(api.put).not.toHaveBeenCalled();
    });

    it('surfaces explicit API validation rejections without saving a successful-looking tier', async () => {
        const apiError = new Error('Request failed');
        apiError.response = { data: { message: 'Threshold must be non-negative.' } };
        api.post.mockRejectedValue(apiError);

        await expect(loyaltyService.createTier({
            tier: 'QA',
            threshold: '100',
            multiplier: '1.5X'
        })).rejects.toBe(apiError);

        expect(localStorage.getItem('loyalty_tiers_data')).toBeNull();
    });

    it('does not send the local fallback ID when creating a server tier', async () => {
        api.post.mockResolvedValue({ data: { success: true } });

        const result = await loyaltyService.createTier({
            tier: 'Gold',
            threshold: '6574',
            multiplier: '1X',
            benefits: 'Free Birthday Drink',
            status: true
        });

        expect(api.post).toHaveBeenCalledWith('/restaurant/loyalty/tiers', {
            tier: 'Gold',
            emoji: '🥇',
            threshold: '6574',
            multiplier: '1X',
            benefits: 'Free Birthday Drink',
            status: true
        });
        expect(result.data.id).toBeDefined();
    });
});
