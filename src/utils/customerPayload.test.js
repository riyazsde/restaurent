import { buildCustomerPayload } from './customerPayload';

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
});
