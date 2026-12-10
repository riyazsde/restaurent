export const isSavedPaymentMethodRequired = (error) => {
  const responseData = error?.response?.data || error?.data || {};
  const errorCode = String(responseData.code || responseData.errorCode || '').toLowerCase();
  if (['payment_method_required', 'no_saved_payment_method', 'card_required'].includes(errorCode)) {
    return true;
  }

  const messages = [
    error?.message,
    responseData.message,
    responseData.error
  ].filter((message) => typeof message === 'string').join(' ');

  return /(?:no|missing|requires?|add|attach|default|saved).{0,40}(?:payment.?method|card)|(?:payment.?method|card).{0,40}(?:required|missing|not found|not configured|attach|saved)/i.test(messages);
};
