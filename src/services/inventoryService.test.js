import api from '../api/api';
import inventoryService from './inventoryService';

jest.mock('../api/api', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn()
  }
}));

describe('inventoryService authenticated list methods', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test.each([
    ['restaurant', inventoryService.getRestaurantInventory, '/restaurant/inventory/getbyauth'],
    ['bar', inventoryService.getBarInventory, '/restaurant/bar-inventory/getbyauth']
  ])('treats a 404 from the %s inventory list as an empty collection', async (_name, getInventory, endpoint) => {
    api.get.mockRejectedValue({
      response: { status: 404, data: { message: 'No inventory found' } }
    });

    await expect(getInventory()).resolves.toEqual({ success: true, data: [] });
    expect(api.get).toHaveBeenCalledWith(endpoint);
  });

  test.each([
    ['restaurant', inventoryService.getRestaurantInventory],
    ['bar', inventoryService.getBarInventory]
  ])('continues to surface non-404 %s inventory list failures', async (_name, getInventory) => {
    api.get.mockRejectedValue({
      response: { status: 500, data: { message: 'Service unavailable' } }
    });

    await expect(getInventory()).rejects.toMatchObject({
      message: 'Service unavailable'
    });
  });

  test('sends the selected restaurant category_id on create and update', async () => {
    const createPayload = {
      ingredient_name: 'QA Tomato',
      category_id: 12,
      category: 12
    };
    const updatePayload = {
      id: 51,
      ingredient_name: 'QA Tomato',
      category_id: 12,
      category: 12
    };
    api.post.mockResolvedValue({ data: { success: true } });
    api.put.mockResolvedValue({ data: { success: true } });

    await inventoryService.createRestaurantInventory(createPayload);
    await inventoryService.updateRestaurantInventory(updatePayload);

    expect(api.post).toHaveBeenCalledWith('/restaurant/inventory/create', createPayload);
    expect(api.put).toHaveBeenCalledWith('/restaurant/inventory/update', {
      ...updatePayload,
      inventory_id: 51
    });
  });
});
