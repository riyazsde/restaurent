import {
  formatCurrency as globalFormatCurrency,
  formatPercentage as globalFormatPercentage
} from './currencyUtils';

/**
 * Calculates the cost of a single ingredient row based on quantity and cost per unit
 * @param {number|string} quantity - Amount of the ingredient used
 * @param {number|string} costPerUnit - Cost per single unit of the ingredient
 * @returns {number} The calculated total cost for this ingredient
 */
export const calculateIngredientCost = (quantity, costPerUnit) => {
  const qty = parseFloat(quantity) || 0;
  const cost = parseFloat(costPerUnit) || 0;
  return qty * cost;
};

/**
 * Calculates how many servings can be made based on current stock and required quantity
 * @param {number|string} requiredQuantity - Amount of ingredient needed for one recipe serving
 * @param {number|string} currentStock - Total available stock of the ingredient
 * @returns {number} The maximum number of servings that can be made
 */
export const calculateMaxServings = (requiredQuantity, currentStock) => {
  const qty = parseFloat(requiredQuantity) || 0;
  const stock = parseFloat(currentStock) || 0;
  if (qty === 0) return 0;
  return Math.floor(stock / qty);
};

/**
 * Calculates the total cost of the recipe by summing up all ingredient costs
 * @param {Array} ingredients - Array of ingredient objects
 * @returns {number} The total cost of the recipe
 */
export const calculateTotalRecipeCost = (ingredients = []) => {
  if (!Array.isArray(ingredients)) return 0;
  return ingredients.reduce((total, ing) => {
    return total + calculateIngredientCost(ing.quantity, ing.cost_per_unit || ing.costPerUnit);
  }, 0);
};

/**
 * Calculates the overall max servings for the recipe (bottlenecked by the ingredient with lowest max servings)
 * @param {Array} ingredients - Array of ingredient objects
 * @returns {number} The maximum number of recipe servings possible
 */
export const calculateRecipeMaxServings = (ingredients = []) => {
  if (!Array.isArray(ingredients) || ingredients.length === 0) return 0;
  
  let lowestServings = Infinity;
  
  ingredients.forEach(ing => {
    const servings = calculateMaxServings(ing.quantity, ing.stock);
    if (servings < lowestServings) {
      lowestServings = servings;
    }
  });
  
  return lowestServings === Infinity ? 0 : lowestServings;
};

/**
 * Calculates the gross profit (Menu Price - Total Recipe Cost)
 * @param {number|string} menuPrice - The selling price of the menu item
 * @param {number|string} totalRecipeCost - The total cost to make the recipe
 * @returns {number} The gross profit
 */
export const calculateGrossProfit = (menuPrice, totalRecipeCost) => {
  const price = parseFloat(menuPrice) || 0;
  const cost = parseFloat(totalRecipeCost) || 0;
  return price - cost;
};

/**
 * Calculates the gross margin percentage ((Profit / Price) * 100)
 * @param {number|string} menuPrice - The selling price of the menu item
 * @param {number|string} totalRecipeCost - The total cost to make the recipe
 * @returns {number} The gross margin percentage
 */
export const calculateGrossMargin = (menuPrice, totalRecipeCost) => {
  const price = parseFloat(menuPrice) || 0;
  const cost = parseFloat(totalRecipeCost) || 0;
  
  if (price === 0) return 0;
  
  const profit = price - cost;
  return (profit / price) * 100;
};

const parseRecipeNumber = (value) => {
  if (value === null || value === undefined || (typeof value === 'string' && !value.trim())) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const getRecipeId = (recipe) =>
  recipe?.recipe_id ?? recipe?.id ?? recipe?._id ?? recipe?.Recipe_id;

const normalizeRecipeIngredients = (ingredients = []) => (
  (Array.isArray(ingredients) ? ingredients : []).map(({ costPerUnit, ...ingredient }) => ({
    ...ingredient,
    quantity: parseRecipeNumber(ingredient.quantity) ?? 0,
    cost_per_unit: parseRecipeNumber(ingredient.cost_per_unit ?? costPerUnit) ?? 0,
    stock: parseRecipeNumber(ingredient.stock) ?? 0
  }))
);

const comparableIngredients = (ingredients) => normalizeRecipeIngredients(ingredients).map((ingredient) => ({
  name: String(ingredient.name ?? ''),
  quantity: ingredient.quantity,
  unit: String(ingredient.unit ?? ''),
  cost_per_unit: ingredient.cost_per_unit,
  stock: ingredient.stock
}));

export const getRecipeMetrics = (recipe = {}) => {
  const menuPrice = parseRecipeNumber(recipe.menu_price) ?? 0;
  const ingredients = Array.isArray(recipe.ingredients) ? recipe.ingredients : [];
  const totalCost = parseRecipeNumber(recipe.recipe_cost) ?? calculateTotalRecipeCost(ingredients);
  const grossMargin = parseRecipeNumber(recipe.gross_margin) ?? calculateGrossMargin(menuPrice, totalCost);
  const maxServings = parseRecipeNumber(recipe.max_servings) ?? calculateRecipeMaxServings(ingredients);

  return {
    menuPrice,
    totalCost,
    grossMargin,
    grossProfit: calculateGrossProfit(menuPrice, totalCost),
    maxServings
  };
};

export const buildRecipeSubmissionPayload = (formData, initialData = null) => {
  const normalizedFields = {
    recipe_name: formData.recipe_name ?? '',
    category: formData.category ?? '',
    menu_price: parseRecipeNumber(formData.menu_price) ?? 0,
    prep_time: formData.prep_time ?? '',
    cook_time: formData.cook_time ?? '',
    ingredients: normalizeRecipeIngredients(formData.ingredients)
  };

  if (initialData) {
    const rawId = getRecipeId(formData) ?? getRecipeId(initialData);
    const numericId = parseRecipeNumber(rawId);
    const id = numericId === null ? rawId : numericId;
    const changedFields = {};

    ['recipe_name', 'category', 'menu_price', 'prep_time', 'cook_time'].forEach((field) => {
      const currentValue = normalizedFields[field];
      const initialValue = field === 'menu_price'
        ? parseRecipeNumber(initialData[field]) ?? 0
        : String(initialData[field] ?? '');
      const normalizedCurrentValue = field === 'menu_price'
        ? currentValue
        : String(currentValue);
      if (normalizedCurrentValue !== initialValue) changedFields[field] = currentValue;
    });

    if (JSON.stringify(comparableIngredients(normalizedFields.ingredients))
      !== JSON.stringify(comparableIngredients(initialData.ingredients))) {
      changedFields.ingredients = normalizedFields.ingredients;
    }

    return { ...(id !== null && id !== undefined ? { id } : {}), ...changedFields };
  }

  const {
    recipe_cost,
    gross_margin,
    max_servings,
    ...editableFormData
  } = formData;
  return { ...editableFormData, ...normalizedFields };
};

export const mergeRecipeMutationResponse = (currentResponse, response, submittedRecipe) => {
  let savedData = response;
  while (
    savedData
    && typeof savedData === 'object'
    && !Array.isArray(savedData)
    && savedData.data
    && typeof savedData.data === 'object'
    && !Array.isArray(savedData.data)
  ) {
    savedData = savedData.data;
  }
  if (!savedData || typeof savedData !== 'object' || Array.isArray(savedData)) savedData = {};

  const currentData = currentResponse?.data;
  const currentRecipes = Array.isArray(currentResponse)
    ? currentResponse
    : Array.isArray(currentData)
      ? currentData
      : Array.isArray(currentData?.recipes)
        ? currentData.recipes
        : [];
  const savedId = getRecipeId(savedData) ?? getRecipeId(submittedRecipe);
  const existingIndex = savedId === null || savedId === undefined
    ? -1
    : currentRecipes.findIndex((recipe) => String(getRecipeId(recipe)) === String(savedId));
  const existingRecipe = existingIndex >= 0 ? currentRecipes[existingIndex] : {};
  const mergedRecipe = { ...existingRecipe, ...submittedRecipe, ...savedData };
  const nextRecipes = [...currentRecipes];

  if (existingIndex >= 0) nextRecipes[existingIndex] = mergedRecipe;
  else nextRecipes.push(mergedRecipe);

  return { success: true, data: nextRecipes };
};

/**
 * Formats a number to a dynamic currency string
 * @param {number|string} value - The value to format
 * @param {string} currency - The currency symbol or code
 * @returns {string} Formatted currency string
 */
export const formatCurrency = (value, currency) => {
  return globalFormatCurrency(value, currency);
};

/**
 * Formats a number to a percentage string
 * @param {number|string} value - The value to format
 * @returns {string} Formatted percentage string
 */
export const formatPercentage = (value) => {
  const num = parseFloat(value) || 0;
  return globalFormatPercentage(num, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
};
