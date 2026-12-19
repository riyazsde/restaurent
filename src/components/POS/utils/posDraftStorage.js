import useAuthStore from '../../../store/authStore';

const POS_DRAFT_STORAGE_KEY = 'pos_draft';
const POS_ORDER_REQUEST_STORAGE_KEY = 'pos_order_request';
let cachedPosOrderRequest = null;

const getScopedStorageKey = (key) => {
    const user = useAuthStore.getState().user;
    const identity =
        user?.Restaurant_id ||
        user?.restaurant_id ||
        user?.id ||
        user?.user_id ||
        user?.email ||
        'anonymous';
    return `${key}_${String(identity).replace(/[^a-z0-9_-]+/gi, '_')}`;
};

const createClientOrderId = () => (
    `pos-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
);

export const preparePosOrderRequest = (orderPayload) => {
    const signature = JSON.stringify(orderPayload);
    let clientOrderId;

    try {
        const savedRequest = JSON.parse(sessionStorage.getItem(getScopedStorageKey(POS_ORDER_REQUEST_STORAGE_KEY)) || 'null');
        if (savedRequest?.signature === signature && savedRequest.clientOrderId) {
            clientOrderId = savedRequest.clientOrderId;
        }
    } catch (error) {
        console.error('Failed to restore POS order request identity:', error);
    }

    if (!clientOrderId && cachedPosOrderRequest?.scope === getScopedStorageKey(POS_ORDER_REQUEST_STORAGE_KEY) && cachedPosOrderRequest?.signature === signature) {
        clientOrderId = cachedPosOrderRequest.clientOrderId;
    }
    if (!clientOrderId) {
        clientOrderId = createClientOrderId();
    }

    cachedPosOrderRequest = { scope: getScopedStorageKey(POS_ORDER_REQUEST_STORAGE_KEY), signature, clientOrderId };
    try {
        sessionStorage.setItem(getScopedStorageKey(POS_ORDER_REQUEST_STORAGE_KEY), JSON.stringify(cachedPosOrderRequest));
    } catch (error) {
        console.error('Failed to persist POS order request identity:', error);
    }

    return {
        signature,
        payload: { ...orderPayload, client_order_id: clientOrderId }
    };
};

export const clearPosOrderRequest = () => {
    cachedPosOrderRequest = null;
    try {
        sessionStorage.removeItem(getScopedStorageKey(POS_ORDER_REQUEST_STORAGE_KEY));
    } catch (error) {
        console.error('Failed to clear POS order request identity:', error);
    }
};

export const loadPosDraft = () => {
    try {
        const storedDraft = sessionStorage.getItem(getScopedStorageKey(POS_DRAFT_STORAGE_KEY));
        if (!storedDraft) return {};

        const draft = JSON.parse(storedDraft);
        if (!draft || typeof draft !== 'object' || Array.isArray(draft)) {
            throw new Error('Stored POS draft is invalid');
        }

        return {
            cartItems: Array.isArray(draft.cartItems) ? draft.cartItems : [],
            selectedDining: draft.selectedDining ?? null,
            diningOption: draft.diningOption ?? null,
            selectedTable: draft.selectedTable ?? null,
            selectedFloor: draft.selectedFloor ?? null,
            selectedSlot: draft.selectedSlot ?? null,
        };
    } catch (error) {
        console.error('Failed to restore POS draft:', error);
        return {};
    }
};

export const savePosDraft = (draft) => {
    try {
        sessionStorage.setItem(getScopedStorageKey(POS_DRAFT_STORAGE_KEY), JSON.stringify(draft));
    } catch (error) {
        console.error('Failed to save POS draft:', error);
    }
};

export const clearPosDraft = () => {
    try {
        sessionStorage.removeItem(getScopedStorageKey(POS_DRAFT_STORAGE_KEY));
    } catch (error) {
        console.error('Failed to clear POS draft:', error);
    }
};
