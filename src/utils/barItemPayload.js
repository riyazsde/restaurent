export const getDrinkCategories = (categories) => (
    (Array.isArray(categories) ? categories : []).filter((category) => {
        const categoryType = String(category?.category_type ?? category?.Category_type ?? '')
            .trim()
            .toLowerCase();
        const status = category?.Status ?? category?.status;
        const isActive = status !== false && status !== 0
            && String(status).trim().toLowerCase() !== 'false'
            && String(status).trim() !== '0';
        return categoryType === 'drink' && isActive;
    })
);

export const buildBarItemPayload = ({
    name,
    description,
    price,
    categoryId,
    size,
    stockQuantity,
    taxId,
    emoji
}) => {
    const itemName = String(name).trim();
    const itemEmoji = String(emoji || '').trim() || '🍸';
    const payload = {
        Title: itemName,
        Description: String(description || '').trim(),
        Price: Number(price),
        Net_Price: 0,
        Items_types_id: Number.isFinite(Number(categoryId)) ? Number(categoryId) : categoryId,
        Variants: [],
        Addons: [],
        Emozi: itemEmoji,
        'item-name': itemName,
        'item-size': String(size || '').trim(),
        'item-quantity': 1,
        'item-stock-quantity': Number(stockQuantity) || 0,
        Status: true
    };

    if (taxId) {
        payload.Tax_id = Number.isFinite(Number(taxId)) ? Number(taxId) : taxId;
    }

    return payload;
};
