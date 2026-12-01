const PAYMENT_METHODS = new Set(['Cash']);

const getItemQuantity = (item) => Number(
    item?.item_Quentry ?? item?.quantity ?? item?.Quantity ?? 1
);

export const validateSplitSettlement = ({ mode, payers, orderTotal, orderItems = [] }) => {
    if (!Number.isSafeInteger(orderTotal) || orderTotal <= 0) return 'invalidTotal';
    if (!Array.isArray(payers) || payers.length < 2 || payers.length > 100) return 'invalidCount';
    if (!['equal', 'custom', 'items'].includes(mode)) return 'invalidMode';

    for (const payer of payers) {
        if (
            !String(payer?.payer ?? '').trim()
            || !PAYMENT_METHODS.has(payer?.payment_method)
        ) {
            return 'invalidPayer';
        }
    }

    if (mode === 'custom') {
        let total = 0;
        for (const payer of payers) {
            const amount = Number(payer.amount);
            if (!Number.isSafeInteger(amount) || amount <= 0) return 'invalidAmount';
            total += amount;
            if (!Number.isSafeInteger(total)) return 'invalidAmount';
        }
        return total === orderTotal ? null : 'totalMismatch';
    }

    if (mode === 'items') {
        if (!Array.isArray(orderItems) || orderItems.length === 0) return 'invalidItems';
        const quantities = orderItems.map(getItemQuantity);
        if (quantities.some(quantity => !Number.isSafeInteger(quantity) || quantity <= 0)) {
            return 'invalidItems';
        }

        const allocated = Array(orderItems.length).fill(0);
        for (const payer of payers) {
            const allocationIndices = Object.keys(payer?.allocations || {});
            if (allocationIndices.some(index => (
                !/^\d+$/.test(index) || Number(index) >= orderItems.length
            ))) {
                return 'invalidAllocation';
            }
            let payerQuantity = 0;
            for (let index = 0; index < orderItems.length; index += 1) {
                const quantity = Number(payer?.allocations?.[index] ?? 0);
                if (!Number.isSafeInteger(quantity) || quantity < 0) return 'invalidAllocation';
                allocated[index] += quantity;
                payerQuantity += quantity;
                if (!Number.isSafeInteger(allocated[index]) || !Number.isSafeInteger(payerQuantity)) {
                    return 'invalidAllocation';
                }
            }
            if (payerQuantity === 0) return 'invalidAllocation';
        }

        return allocated.every((quantity, index) => quantity === quantities[index])
            ? null
            : 'invalidAllocation';
    }

    return null;
};

export const buildSplitSettlementPayload = ({ mode, payers, idempotencyKey }) => ({
    mode,
    idempotency_key: idempotencyKey,
    payers: payers.map((payer) => {
        const normalized = {
            payer: payer.payer.trim(),
            payment_method: payer.payment_method
        };
        if (mode === 'custom') normalized.amount = Number(payer.amount);
        if (mode === 'items') {
            normalized.items = Object.entries(payer.allocations || {})
                .map(([lineIndex, quantity]) => ({
                    line_index: Number(lineIndex),
                    quantity: Number(quantity)
                }))
                .filter(item => item.quantity > 0);
        }
        return normalized;
    })
});

export const hasSplitSettlement = (settlement) => (
    Array.isArray(settlement?.payments) && settlement.payments.length > 0
);

export const isSplitSettlementPaid = (settlement) => (
    String(settlement?.payment_status ?? '').toLowerCase() === 'success'
    && Array.isArray(settlement?.payments)
    && settlement.payments.length > 0
    && settlement.payments.every(payment => (
        String(payment?.payment_status ?? '').toLowerCase() === 'paid'
    ))
);
