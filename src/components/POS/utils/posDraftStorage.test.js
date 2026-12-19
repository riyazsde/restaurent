import {
    clearPosOrderRequest,
    preparePosOrderRequest
} from './posDraftStorage';

describe('POS order request identity', () => {
    beforeEach(() => {
        clearPosOrderRequest();
    });

    afterEach(() => {
        clearPosOrderRequest();
    });

    test('reuses the client order ID for an identical retry', () => {
        const orderPayload = { Customer_id: 7, Total: 6825 };

        const firstRequest = preparePosOrderRequest(orderPayload);
        const retryRequest = preparePosOrderRequest(orderPayload);

        expect(firstRequest.signature).toBe(retryRequest.signature);
        expect(retryRequest.payload.client_order_id).toBe(firstRequest.payload.client_order_id);
        expect(firstRequest.payload).toMatchObject(orderPayload);
    });

    test('uses a new client order ID when the order payload changes', () => {
        const firstRequest = preparePosOrderRequest({ Total: 6825 });
        const changedRequest = preparePosOrderRequest({ Total: 7000 });

        expect(changedRequest.payload.client_order_id).not.toBe(firstRequest.payload.client_order_id);
    });

    test('restores the client order ID from session storage', () => {
        const request = preparePosOrderRequest({ Total: 6825 });
        clearPosOrderRequest();
        sessionStorage.setItem('pos_order_request_anonymous', JSON.stringify({
            signature: request.signature,
            clientOrderId: request.payload.client_order_id
        }));

        expect(preparePosOrderRequest({ Total: 6825 }).payload.client_order_id)
            .toBe(request.payload.client_order_id);
    });
});
