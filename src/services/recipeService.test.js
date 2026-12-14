import api from '../api/api';
import recipeService from './recipeService';

jest.mock('../api/api', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    put: jest.fn(),
    post: jest.fn()
  }
}));

describe('recipeService.getRecipes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('treats a 404 from the authenticated recipe list as an empty collection', async () => {
    api.get.mockRejectedValue({
      response: { status: 404, data: { message: 'No recipes found' } }
    });

    await expect(recipeService.getRecipes()).resolves.toEqual({ success: true, data: [] });
    expect(api.get).toHaveBeenCalledWith('/admin/recipe/getbyauth');
  });

  test('continues to surface non-404 list failures', async () => {
    api.get.mockRejectedValue({
      response: { status: 500, data: { message: 'Service unavailable' } }
    });

    await expect(recipeService.getRecipes()).rejects.toMatchObject({
      status: 500,
      message: 'Service unavailable'
    });
  });

});

describe('recipeService.updateRecipe', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('sends a price-only update with the recipe ID using PUT', async () => {
    api.put.mockResolvedValue({ data: { success: true, data: { menu_price: 3000 } } });

    await recipeService.updateRecipe({ id: 123, menu_price: 3000 });

    expect(api.put).toHaveBeenCalledWith('/admin/recipe/update', { id: 123, menu_price: 3000 });
    expect(api.post).not.toHaveBeenCalled();
  });

  test('rejects updates without a recipe ID', async () => {
    await expect(recipeService.updateRecipe({ menu_price: 3000 })).rejects.toMatchObject({
      message: 'Recipe ID is required for update'
    });
    expect(api.put).not.toHaveBeenCalled();
  });
});
