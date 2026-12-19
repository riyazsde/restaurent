import {
  buildCustomerPayload,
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

  it('requires DOB when building a customer creation payload', () => {
    expect(() => buildCustomerPayload({
      Name: 'Alex Morgan',
      phone: '+15551234567',
      DOB: ''
    }, { requireDOB: true })).toThrow('Date of Birth is required');
  });

  it('accepts a DOB on the 18th birthday and rejects a younger customer', () => {
    const today = new Date(2026, 5, 15);

    expect(getLatestDateOfBirth(18, today)).toBe('2008-06-15');
    expect(isAtLeastAge('2008-06-15', 18, today)).toBe(true);
    expect(isAtLeastAge('2008-06-16', 18, today)).toBe(false);
    expect(isAtLeastAge('', 18, today)).toBe(false);
  });
});
