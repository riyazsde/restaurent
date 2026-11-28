export const buildCustomerPayload = (customerData = {}, { requireDOB = false } = {}) => {
  const dob = typeof customerData.DOB === 'string'
    ? customerData.DOB.trim()
    : customerData.DOB;

  if (requireDOB && !dob) {
    throw new Error('Date of Birth is required');
  }

  return {
    ...customerData,
    DOB: dob || null,
    ...(customerData.phone
      ? { phone: String(customerData.phone).trim().replace(/[\s\-()]/g, '') }
      : {})
  };
};
