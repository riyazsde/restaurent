import api from '../api/api';
import variantsService from './variantsService';

jest.mock('../api/api', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn()
  }
}));

describe('variantsService API contract', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('lists only authenticated active variants and preserves an empty list', async () => {
    api.get.mockResolvedValue({ data: { success: true, data: [] } });

    await expect(variantsService.getAllVariants()).resolves.toEqual({ success: true, data: [] });
    expect(api.get).toHaveBeenCalledTimes(1);
    expect(api.get).toHaveBeenCalledWith('/restaurant/item_variants/getbyauth');
    expect(api.post).not.toHaveBeenCalled();
  });

  test('does not fall back to the unauthenticated global list on list errors', async () => {
    api.get.mockRejectedValue({ response: { status: 500, data: { message: 'Unavailable' } } });

    await expect(variantsService.getAllVariants()).rejects.toMatchObject({ status: 500 });
    expect(api.get).toHaveBeenCalledTimes(1);
    expect(api.get).toHaveBeenCalledWith('/restaurant/item_variants/getbyauth');
  });

  test('reads and deletes definitions by item_Variants_id', async () => {
    api.get.mockResolvedValue({ data: { success: true, data: { item_Variants_id: 12 } } });
    api.delete.mockResolvedValue({ data: { success: true } });

    await variantsService.getVariantById(12);
    await variantsService.deleteVariant(12);

    expect(api.get).toHaveBeenCalledWith('/restaurant/item_variants/get/12');
    expect(api.delete).toHaveBeenCalledWith('/restaurant/item_variants/delete/12');
  });

  test('sends JSON for create and update requests', async () => {
    const createPayload = { Variants: 'Pizza XL', prices: 3.5, Status: true };
    const updatePayload = { id: 12, Variants: 'Pizza Large', prices: 4 };
    api.post.mockResolvedValue({ data: { success: true, data: { item_Variants_id: 12 } } });
    api.put.mockResolvedValue({ data: { success: true } });

    await variantsService.createVariant(createPayload);
    await variantsService.updateVariant(updatePayload);

    expect(api.post).toHaveBeenCalledWith('/restaurant/item_variants/create', createPayload, {
      headers: { 'Content-Type': 'application/json' }
    });
    expect(api.put).toHaveBeenCalledWith('/restaurant/item_variants/update', updatePayload, {
      headers: { 'Content-Type': 'application/json' }
    });
  });

  test('deletes an item mapping by item_map_Variants_id', async () => {
    api.delete.mockResolvedValue({ data: { success: true } });

    await variantsService.deleteVariantMapping(42);

    expect(api.delete).toHaveBeenCalledWith('/restaurant/item_map_variants/delete/42');
  });
});
