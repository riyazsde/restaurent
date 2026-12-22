import api from '../api/api';
import itemTypesService from './itemTypesService';

jest.mock('../api/api', () => ({
    __esModule: true,
    default: { post: jest.fn() }
}));

describe('itemTypesService.createItemType', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        api.post.mockResolvedValue({ data: { success: true } });
    });

    it('supplies a valid emoji when a Drink category omits one', async () => {
        const category = {
            emozi: '',
            Name: 'Bar Drinks',
            details: 'Wine and cocktails',
            category_type: 'Drink',
            Status: true
        };

        await itemTypesService.createItemType(category);

        expect(api.post).toHaveBeenCalledWith('/admin/items_types/create', {
            ...category,
            emozi: '🍸'
        });
        expect(category.emozi).toBe('');
    });

    it('does not replace a supplied category emoji', async () => {
        await itemTypesService.createItemType({
            emozi: '🍺',
            Name: 'Beer',
            category_type: 'Drink'
        });

        expect(api.post).toHaveBeenCalledWith('/admin/items_types/create', expect.objectContaining({
            emozi: '🍺'
        }));
    });
});
