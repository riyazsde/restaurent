import api from '../api/api';
import inventoryService from './inventoryService';

jest.mock('../api/api', () => ({
  __esModule: true,
  default: {
    get: jest.fn()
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
});
