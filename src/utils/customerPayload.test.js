import {
  buildCustomerPayload,
  getCustomerDateOfBirth,
  getLatestDateOfBirth,
  isAtLeastAge
} from './customerPayload';

describe('buildCustomerPayload', () => {
  it('uses the shared uppercase DOB field and normalizes phone numbers', () => {
    expect(buildCustomerPayload({
      Name: 'Alex Morgan',
      phone: '+1 (555) 123-4567',
      DOB: '1990-01-02'
    })).toEqual({
      Name: 'Alex Morgan',
      phone: '+15551234567',
      DOB: '1990-01-02'
    });
  });

  it('omits a blank DOB when building a customer creation payload', () => {
    expect(buildCustomerPayload({
      Name: 'Alex Morgan',
      phone: '+15551234567',
      DOB: ''
    }, { omitEmptyDOB: true })).toEqual({
      Name: 'Alex Morgan',
      phone: '+15551234567'
    });
  });

  it('keeps sending null when an update clears an existing DOB', () => {
    expect(buildCustomerPayload({
      Name: 'Alex Morgan',
      DOB: ''
    })).toEqual({
      Name: 'Alex Morgan',
      DOB: null
    });
  });

  it('reads the API date-only DOB without shifting its calendar date', () => {
    expect(getCustomerDateOfBirth({
      dob_date: '2000-02-29',
      DOB: '2000-02-28T18:30:00.000Z'
    })).toBe('2000-02-29');
    expect(getCustomerDateOfBirth({
      DOB: '2000-02-29T00:00:00+05:30'
    })).toBe('2000-02-29');
  });

  it('accepts a DOB on the 18th birthday and rejects a younger customer', () => {
    const today = new Date(2026, 5, 15);

    expect(getLatestDateOfBirth(18, today)).toBe('2008-06-15');
    expect(isAtLeastAge('2008-06-15', 18, today)).toBe(true);
    expect(isAtLeastAge('2008-06-16', 18, today)).toBe(false);
    expect(isAtLeastAge('', 18, today)).toBe(false);
  });
});
