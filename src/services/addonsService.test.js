import api from '../api/api';
import addonsService from './addonsService';

jest.mock('../api/api', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn()
  }
}));

describe('addonsService API contract', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('lists add-ons using getbyauth only', async () => {
    const addons = [{ item_Addons_id: 12, Addons: 'Extra Sauce', prices: 50 }];
    api.get.mockResolvedValue({ data: { success: true, data: addons } });

    await expect(addonsService.getAllAddons()).resolves.toEqual({ success: true, data: addons });
    expect(api.get).toHaveBeenCalledTimes(1);
    expect(api.get).toHaveBeenCalledWith('/restaurant/item_addons/getbyauth');
  });

  test('reads and deletes by the item_Addons_id', async () => {
    api.get.mockResolvedValue({ data: { success: true, data: { item_Addons_id: 12 } } });
    api.delete.mockResolvedValue({ data: { success: true } });

    await addonsService.getAddonById(12);
    await addonsService.deleteAddon(12);

    expect(api.get).toHaveBeenCalledWith('/restaurant/item_addons/get/12');
    expect(api.delete).toHaveBeenCalledWith('/restaurant/item_addons/delete/12');
  });

  test('sends JSON for create and update requests', async () => {
    const createPayload = { Addons: 'Extra Garlic Sauce', prices: 50, Status: true };
    const updatePayload = { id: 12, Addons: 'Extra Sauce', prices: 75 };
    api.post.mockResolvedValue({ data: { success: true, data: { item_Addons_id: 12 } } });
    api.put.mockResolvedValue({ data: { success: true } });

    await addonsService.createAddon(createPayload);
    await addonsService.updateAddon(updatePayload);

    expect(api.post).toHaveBeenCalledWith('/restaurant/item_addons/create', createPayload, {
      headers: { 'Content-Type': 'application/json' }
    });
    expect(api.put).toHaveBeenCalledWith('/restaurant/item_addons/update', updatePayload, {
      headers: { 'Content-Type': 'application/json' }
    });
  });
});
