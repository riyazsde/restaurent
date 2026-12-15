import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import PaymentConnectorsModal from './PaymentConnectorsModal';
import { gatewayPaymentsApi } from '../../api/gatewayPayments.api';

jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key, fallback) => fallback || key
    })
}));

jest.mock('react-toastify', () => ({
    toast: { success: jest.fn(), error: jest.fn() }
}));

jest.mock('../../api/gatewayPayments.api', () => ({
    gatewayPaymentsApi: {
        provisionConnector: jest.fn()
    }
}));

describe('PaymentConnectorsModal', () => {
    beforeEach(() => {
        gatewayPaymentsApi.provisionConnector.mockReset();
    });

    test('disables saving when the owner link is missing', () => {
        render(
            <PaymentConnectorsModal
                isOpen
                onClose={jest.fn()}
                restaurant={{ Clients_id: 12, Name: 'Sayaji' }}
            />
        );

        expect(screen.getByText('Link a restaurant owner to configure payment connectors')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Save connector' })).toBeDisabled();
    });

    test('saves MTN TEST connector details using the linked owner ID', async () => {
        gatewayPaymentsApi.provisionConnector.mockResolvedValue({
            data: {
                data: {
                    provider: 'mtn',
                    country: 'CI',
                    environment: 'test',
                    merchant_account_id: 'demo-ci-mtn',
                    enabled: false
                }
            }
        });
        render(
            <PaymentConnectorsModal
                isOpen
                onClose={jest.fn()}
                restaurant={{ Clients_id: 12, Owner_User_id: 18, Name: 'Sayaji' }}
            />
        );

        fireEvent.change(screen.getByLabelText(/Merchant wallet ID/i), {
            target: { value: 'demo-ci-mtn' }
        });
        fireEvent.change(screen.getByLabelText(/Connector HTTPS origin/i), {
            target: { value: 'https://demo-connector.example.com' }
        });
        fireEvent.change(screen.getByLabelText(/Connector token/i), {
            target: { value: 'demo-secret-mtn' }
        });
        fireEvent.click(screen.getByRole('button', { name: 'Save connector' }));

        await waitFor(() => {
            expect(gatewayPaymentsApi.provisionConnector).toHaveBeenCalledWith(
                18,
                'CI',
                'mtn',
                'test',
                {
                    merchant_account_id: 'demo-ci-mtn',
                    connector_url: 'https://demo-connector.example.com',
                    connector_token: 'demo-secret-mtn'
                }
            );
        });
        await waitFor(() => {
            expect(screen.getByText(/awaiting restaurant owner activation/i)).toBeInTheDocument();
        });
    });
});
