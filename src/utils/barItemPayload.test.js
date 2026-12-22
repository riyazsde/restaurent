import { buildBarItemPayload, getDrinkCategories } from './barItemPayload';

describe('bar item payload', () => {
    test('only exposes active Drink categories', () => {
        const categories = [
            { Items_types_id: 1, Name: 'Beer', category_type: 'Drink', Status: true },
            { Items_types_id: 2, Name: 'Food', category_type: 'Food', Status: true },
            { Items_types_id: 3, Name: 'Wine', category_type: 'Drink', Status: false }
        ];

        expect(getDrinkCategories(categories)).toEqual([categories[0]]);
    });

    test('builds the item API payload and only sends a selected tax', () => {
        expect(buildBarItemPayload({
            name: ' House Lager Bottle ',
            description: '330 ml bottle',
            price: '600',
            categoryId: '12',
            size: '330 ml',
            stockQuantity: '25'
        })).toEqual({
            Title: 'House Lager Bottle',
            Description: '330 ml bottle',
            Price: 600,
            Net_Price: 0,
            Items_types_id: 12,
            Variants: [],
            Addons: [],
            Emozi: '🍸',
            'item-name': 'House Lager Bottle',
            'item-size': '330 ml',
            'item-quantity': 1,
            'item-stock-quantity': 25,
            Status: true
        });

        expect(buildBarItemPayload({
            name: 'House Lager Glass',
            price: 600,
            categoryId: 12,
            stockQuantity: 0,
            taxId: '4'
        }).Tax_id).toBe(4);
    });

    test('uses the selected category emoji and falls back when it is missing', () => {
        const baseItem = {
            name: 'House Lager',
            price: '600',
            categoryId: '12'
        };

        expect(buildBarItemPayload({ ...baseItem, emoji: '🍺' }).Emozi).toBe('🍺');
        expect(buildBarItemPayload({ ...baseItem, emoji: '' }).Emozi).toBe('🍸');
    });
});
