import api from '../api/api';
import recipeService from './recipeService';

jest.mock('../api/api', () => ({
  __esModule: true,
  default: {
    get: jest.fn()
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
