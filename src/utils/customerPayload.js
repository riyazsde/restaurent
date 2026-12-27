export const getCustomerDateOfBirth = (customer) => {
  const dob = customer?.dob_date ?? customer?.DOB;
  return typeof dob === 'string' ? dob.slice(0, 10) : '';
};

export const buildCustomerPayload = (customerData = {}, { omitEmptyDOB = false } = {}) => {
  const { DOB: rawDob, ...payload } = customerData;
  const dob = typeof rawDob === 'string' ? rawDob.trim() : rawDob;

  return {
    ...payload,
    ...(dob ? { DOB: dob } : omitEmptyDOB ? {} : { DOB: null }),
    ...(customerData.phone
      ? { phone: String(customerData.phone).trim().replace(/[\s\-()]/g, '') }
      : {})
  };
};

export const getLatestDateOfBirth = (minimumAge = 18, referenceDate = new Date()) => {
  const year = referenceDate.getFullYear() - minimumAge;
  const month = referenceDate.getMonth();
  const day = Math.min(
    referenceDate.getDate(),
    new Date(year, month + 1, 0).getDate()
  );

  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

export const isAtLeastAge = (dateOfBirth, minimumAge = 18, referenceDate = new Date()) => {
  if (typeof dateOfBirth !== 'string') return false;

  const normalizedDate = dateOfBirth.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalizedDate)) return false;

  const parsedDate = new Date(`${normalizedDate}T00:00:00.000Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== normalizedDate) {
    return false;
  }

  return normalizedDate <= getLatestDateOfBirth(minimumAge, referenceDate);
};
