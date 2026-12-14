import {
  buildRecipeSubmissionPayload,
  getRecipeMetrics,
  mergeRecipeMutationResponse
} from './recipeUtils';

const ingredients = [
  { name: 'Burger bun', quantity: 1, unit: 'piece', cost_per_unit: 200, stock: 30 },
  { name: 'Veg patty', quantity: 1, unit: 'piece', cost_per_unit: 500, stock: 20 },
  { name: 'Lettuce', quantity: 20, unit: 'g', cost_per_unit: 3, stock: 600 },
  { name: 'Sauce', quantity: 25, unit: 'g', cost_per_unit: 4, stock: 750 }
];

describe('recipe API calculations', () => {
  test('uses the API metrics and calculates profit from menu price minus recipe cost', () => {
    expect(getRecipeMetrics({
      menu_price: 3500,
      recipe_cost: 860,
      gross_margin: 75.43,
      max_servings: 20,
      ingredients
    })).toEqual({
      menuPrice: 3500,
      totalCost: 860,
      grossMargin: 75.43,
      grossProfit: 2640,
      maxServings: 20
    });
  });

  test('recalculates profit and margin correctly when the saved menu price changes', () => {
    expect(getRecipeMetrics({
      menu_price: 3000,
      recipe_cost: 860,
      gross_margin: 71.33,
      max_servings: 20,
      ingredients
    })).toMatchObject({
      grossProfit: 2140,
      grossMargin: 71.33
    });
  });

  test('sends only changed fields for an existing recipe price update', () => {
    const initialData = {
      id: 123,
      recipe_name: 'Classic Veg Burger',
      category: 'Main Course',
      menu_price: 3500,
      prep_time: '10 min',
      cook_time: '15 min',
      ingredients,
      recipe_cost: 860,
      gross_margin: 75.43,
      max_servings: 20
    };

    expect(buildRecipeSubmissionPayload({ ...initialData, menu_price: '3000' }, initialData))
      .toEqual({ id: 123, menu_price: 3000 });
  });

  test('merges API calculation results into the existing recipe list cache', () => {
    const previousResponse = {
      success: true,
      data: [{
        id: 123,
        recipe_name: 'Classic Veg Burger',
        menu_price: 3500,
        recipe_cost: 860,
        gross_margin: 75.43,
        max_servings: 20,
        ingredients
      }]
    };
    const response = {
      success: true,
      data: { menu_price: 3000, recipe_cost: 860, gross_margin: 71.33, max_servings: 20 }
    };

    const result = mergeRecipeMutationResponse(previousResponse, response, {
      id: 123,
      menu_price: 3000
    });

    expect(result.data).toHaveLength(1);
    expect(result.data[0]).toMatchObject({
      id: 123,
      recipe_name: 'Classic Veg Burger',
      menu_price: 3000,
      recipe_cost: 860,
      gross_margin: 71.33,
      max_servings: 20,
      ingredients
    });
  });
});
