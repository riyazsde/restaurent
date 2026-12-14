import { isCountryActive, toCountryIdPayload, toCountryOption } from './countryUtils';

describe('country option helpers', () => {
  test('recognizes inactive countries and normalizes IDs without inventing options', () => {
    expect(isCountryActive({ Status: false })).toBe(false);
    expect(isCountryActive({ status: 'false' })).toBe(false);
    expect(isCountryActive({ Status: true })).toBe(true);
    expect(toCountryOption({ Country_id: 7, Country_name: 'India' })).toEqual({
      id: '7',
      name: 'India'
    });
    expect(toCountryOption({ Country_name: 'Unknown' })).toBeNull();
  });

  test('preserves string IDs and converts numeric IDs for the registration API', () => {
    expect(toCountryIdPayload('7')).toBe(7);
    expect(toCountryIdPayload('country-id')).toBe('country-id');
  });
});
