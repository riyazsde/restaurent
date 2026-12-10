export const normalizeVariantAssignments = (assignments) => assignments
    .map((mapping) => ({
        variantId: typeof mapping.item_Variants_id === 'object' && mapping.item_Variants_id !== null
            ? mapping.item_Variants_id.item_Variants_id
            : mapping.item_Variants_id,
        mappingId: mapping.item_map_Variants_id
    }))
    .filter((mapping) => mapping.variantId !== undefined && mapping.variantId !== null);

export const getRemovedVariantMappingIds = (mappings, selectedVariantIds) => {
    const selectedIds = new Set(selectedVariantIds.map((id) => String(id)));
    return mappings
        .filter((mapping) => mapping.mappingId != null && !selectedIds.has(String(mapping.variantId)))
        .map((mapping) => mapping.mappingId);
};
