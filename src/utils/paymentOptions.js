const isOptionEnabled = (option) => {
    const status = option?.Status ?? option?.status ?? option?.enabled;
    if (status === undefined || status === null) return true;
    if (typeof status === 'boolean') return status;
    if (typeof status === 'number') return status !== 0;
    return !['false', 'inactive', 'disabled', '0'].includes(String(status).trim().toLowerCase());
};

export const normalizePaymentOptionMethods = (data) => {
    if (Array.isArray(data)) return data;
    if (!Array.isArray(data?.methods)) return [];

    const groupId = data.Payment_Options_id
        ?? data.payment_options_id
        ?? data.id;
    const groupStatus = data.Status ?? data.status ?? data.enabled;
    return data.methods.map((method, index) => ({
        ...method,
        Status: method?.Status ?? method?.status ?? method?.enabled ?? groupStatus,
        _paymentOptionGroupId: groupId,
        _paymentOptionGroup: data.methods,
        _paymentOptionGroupIndex: index
    }));
};

export const findPaymentOption = (paymentOptions, methodName) => {
    const method = String(methodName || '').trim().toLowerCase();
    if (!method || !Array.isArray(paymentOptions)) return null;
    let disabledMatch = null;

    for (const paymentOption of paymentOptions) {
        const nestedOptions = [
            ...(Array.isArray(paymentOption?.methods) ? paymentOption.methods : []),
            ...(Array.isArray(paymentOption?.PaymentOption)
                ? paymentOption.PaymentOption
                : paymentOption?.PaymentOption
                    ? [paymentOption.PaymentOption]
                    : []),
            paymentOption
        ];

        for (const option of nestedOptions) {
            if (!option) continue;

            const name = String(
                option.option
                || option.Name
                || option.name
                || paymentOption.Name
                || paymentOption.name
                || ''
            ).trim().toLowerCase();
            if (!name.includes(method)) continue;

            const methodId = option.Payment_Options_id
                ?? option.payment_options_id
                ?? option.id;
            const groupId = option._paymentOptionGroupId
                ?? paymentOption.Payment_Options_id
                ?? paymentOption.payment_options_id
                ?? paymentOption.id;
            const groupedOptions = option._paymentOptionGroup
                ?? (Array.isArray(paymentOption?.methods)
                    ? paymentOption.methods
                    : Array.isArray(paymentOption?.PaymentOption)
                        ? paymentOption.PaymentOption
                        : []);
            const targetIndex = Number.isInteger(option._paymentOptionGroupIndex)
                ? option._paymentOptionGroupIndex
                : groupedOptions.indexOf(option);
            const match = {
                id: (methodId ?? groupId) === undefined || (methodId ?? groupId) === null || (methodId ?? groupId) === ''
                    ? null
                    : methodId ?? groupId,
                enabled: isOptionEnabled(paymentOption) && isOptionEnabled(option),
                methodId: methodId === undefined || methodId === null || methodId === '' ? null : methodId,
                groupedOptions,
                targetIndex,
                usesGroupedRecord: methodId == null && groupedOptions.length > 1
            };
            if (match.enabled) return match;
            if (!disabledMatch) disabledMatch = match;
        }
    }

    return disabledMatch;
};

export const findPaymentOptionId = (paymentOptions, methodName) => {
    const paymentOption = findPaymentOption(paymentOptions, methodName);
    return paymentOption?.enabled ? paymentOption.id : null;
};
