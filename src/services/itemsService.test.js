import api from '../api/api';
import itemsService from './itemsService';

jest.mock('../api/api', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn()
  }
}));

describe('itemsService allergens and dietary tags', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('reads saved allergens and dietary tags by item ID', async () => {
    const item = {
      Items_id: 101,
      Allergens: ['Milk', 'Gluten'],
      DietaryTags: ['Vegetarian']
    };
    api.get.mockResolvedValue({ data: { success: true, data: item } });

    const response = await itemsService.getItemById(101);

    expect(api.get).toHaveBeenCalledWith('/admin/items/get/101');
    expect(response.data).toEqual(item);
  });

  test('creates an item with JSON content type and returns its created ID', async () => {
    const payload = {
      Title: 'Margherita',
      Price: 9.99,
      Items_types_id: 12,
      Allergens: ['Milk', 'Gluten'],
      DietaryTags: ['Vegetarian']
    };
    const responseBody = { success: true, data: { Items_id: 101 } };
    api.post.mockResolvedValue({ data: responseBody });

    const response = await itemsService.createItem(payload);

    expect(api.post).toHaveBeenCalledWith('/admin/items/create', payload, {
      headers: { 'Content-Type': 'application/json' }
    });
    expect(response.data.Items_id).toBe(101);
  });

  test('updates only supplied lists and supports clearing both lists', async () => {
    const allergensUpdate = { id: 101, Allergens: ['Milk', 'Gluten', 'Soya'] };
    const clearUpdate = { id: 101, Allergens: [], DietaryTags: [] };
    api.put.mockResolvedValue({ data: { success: true } });

    await itemsService.updateItem(allergensUpdate);
    await itemsService.updateItem(clearUpdate);

    expect(api.put).toHaveBeenNthCalledWith(1, '/admin/items/update', allergensUpdate, {
      headers: { 'Content-Type': 'application/json' }
    });
    expect(api.put).toHaveBeenNthCalledWith(2, '/admin/items/update', clearUpdate, {
      headers: { 'Content-Type': 'application/json' }
    });
  });
});
