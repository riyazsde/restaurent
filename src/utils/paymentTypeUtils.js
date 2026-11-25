export const getPaymentTypeId = (payment) =>
    payment?.payment_type_id ??
    payment?.Payment_Options_id ??
    payment?.id ??
    payment?._id ??
    null;

export const getPaymentTypeName = (payment) =>
    payment?.Name ??
    payment?.PaymentOption?.[0]?.option ??
    payment?.PaymentOption?.option ??
    payment?.option ??
    '';

export const getPaymentTypeDescription = (payment) => {
    const nested = Array.isArray(payment?.PaymentOption)
        ? payment.PaymentOption[0]
        : payment?.PaymentOption;

    const description =
        payment?.Details ??
        payment?.details ??
        payment?.description ??
        payment?.nodes ??
        nested?.Details ??
        nested?.details ??
        nested?.description ??
        nested?.nodes ??
        '';

    return typeof description === 'string' ? description : String(description ?? '');
};

export const buildPaymentTypePayload = (payment) => {
    const name = getPaymentTypeName(payment);
    const details = getPaymentTypeDescription(payment);
    const nestedId =
        payment?.PaymentOption?.[0]?._id ??
        payment?.PaymentOption?._id ??
        payment?._id ??
        undefined;

    const nested = {
        option: name,
        Details: details,
        description: details,
        ...(nestedId ? { _id: nestedId } : {})
    };

    return {
        Name: name,
        image: payment?.image ?? '',
        Status: payment?.Status !== false,
        Details: details,
        nodes: details,
        PaymentOption: [nested]
    };
};
