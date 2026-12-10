import { getRemovedVariantMappingIds, normalizeVariantAssignments } from './variantAssignments';

describe('variant assignment helpers', () => {
  test('normalizes direct and mapping-backed assignments from the API shape', () => {
    expect(normalizeVariantAssignments([
      { item_Variants_id: 7, item_map_Variants_id: null, prices: 2 },
      { item_Variants_id: { item_Variants_id: 8 }, item_map_Variants_id: 42, prices: 3 }
    ])).toEqual([
      { variantId: 7, mappingId: null },
      { variantId: 8, mappingId: 42 }
    ]);
  });

  test('removes only unchecked mapping records, not direct-array assignments', () => {
    const mappings = [
      { variantId: 7, mappingId: null },
      { variantId: 8, mappingId: 42 },
      { variantId: 9, mappingId: 43 }
    ];

    expect(getRemovedVariantMappingIds(mappings, [7, '8'])).toEqual([43]);
  });
});
