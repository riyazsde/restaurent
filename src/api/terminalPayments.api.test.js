import api from './api';
import { terminalPaymentsApi } from './terminalPayments.api';

jest.mock('./api', () => ({
    __esModule: true,
    default: {
        post: jest.fn()
    }
}));

describe('terminal payment API', () => {
    beforeEach(() => {
        api.post.mockReset();
    });

    it('sends terminal idempotency keys as headers, not request-body fields', async () => {
        const payload = {
            order_id: 429,
            device_serial: 'TERMINAL_SERIAL',
            provider: 'BANK_PROVIDER',
            merchant_account_id: 'MERCHANT_ACCOUNT_ID'
        };
        const idempotencyKey = 'order-429-terminal-v1';
        api.post.mockResolvedValue({ data: { success: true } });

        await terminalPaymentsApi.start(payload, idempotencyKey);

        expect(api.post).toHaveBeenCalledWith(
            '/employee/terminal-payments/start',
            payload,
            { headers: { 'Idempotency-Key': idempotencyKey } }
        );
        expect(payload).not.toHaveProperty('idempotency_key');
    });
});
