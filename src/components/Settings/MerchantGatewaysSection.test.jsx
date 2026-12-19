import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import MerchantGatewaysSection from './MerchantGatewaysSection';
import { useMerchantPaymentConfigs, usePaymentGateways, useStripeConnectStatus } from '../../hooks/queries/usePaymentIntegrations';
import { useAuthenticatedUser } from '../../hooks/queries/useEmployee';
import { useRestaurant } from '../../hooks/queries/usePos';
import { useDevices } from '../../hooks/queries/useDevices';
import { usePaymentOptionsAuth, usePaymentTypes } from '../../hooks/queries/usePaymentTypes';
import { gatewayPaymentsApi } from '../../api/gatewayPayments.api';

const mockAuthStoreState = { userRole: 'Restaurant Owner', user: {} };

jest.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key) => key })
}));

jest.mock('../../api/gatewayPayments.api', () => ({
    gatewayPaymentsApi: {
        provisionConnector: jest.fn().mockResolvedValue({ data: { success: true } }),
        check: jest.fn(),
        update: jest.fn()
    }
}));

jest.mock('react-router-dom', () => ({
    ...jest.requireActual('react-router-dom'),
    useNavigate: () => jest.fn()
}));

jest.mock('@tanstack/react-query', () => ({
    useMutation: ({ mutationFn, onSuccess, onError }) => ({
        isPending: false,
        mutate: (...args) => Promise.resolve()
            .then(() => mutationFn(...args))
            .then((result) => onSuccess?.(result, ...args))
            .catch((error) => onError?.(error, ...args)),
        mutateAsync: async (...args) => {
            const result = await mutationFn(...args);
            await onSuccess?.(result, ...args);
            return result;
        }
    }),
    useQueryClient: () => ({ invalidateQueries: jest.fn() })
}));

jest.mock('react-toastify', () => ({
    toast: { success: jest.fn(), error: jest.fn() }
}));

jest.mock('../../store/authStore', () => ({
    __esModule: true,
    default: (selector) => selector(mockAuthStoreState)
}));

jest.mock('../../hooks/queries/usePaymentIntegrations', () => ({
    useMerchantPaymentConfigs: jest.fn(),
    useSaveMerchantPaymentConfig: () => ({ isPending: false, mutateAsync: jest.fn() }),
    usePaymentGateways: jest.fn(),
    useStripeConnectStatus: jest.fn()
}));

jest.mock('../../hooks/queries/useEmployee', () => ({
    useAuthenticatedUser: jest.fn()
}));

jest.mock('../../hooks/queries/usePos', () => ({
    useRestaurant: jest.fn()
}));

jest.mock('../../hooks/queries/useDevices', () => ({
    useDevices: jest.fn()
}));

jest.mock('../../hooks/queries/usePaymentTypes', () => ({
    usePaymentOptionsAuth: jest.fn(),
    useCreatePaymentOption: () => ({ isPending: false, mutateAsync: jest.fn() }),
    useUpdatePaymentOption: () => ({ isPending: false, mutateAsync: jest.fn() }),
    usePaymentTypes: jest.fn()
}));

describe('MerchantGatewaysSection mobile money setup', () => {
    beforeEach(() => {
        gatewayPaymentsApi.provisionConnector.mockClear();
        mockAuthStoreState.userRole = 'Restaurant Owner';
        useMerchantPaymentConfigs.mockReturnValue({ data: [] });
        mockAuthStoreState.user = {};
        usePaymentGateways.mockReturnValue({
            data: { configs: [], providers: [] },
            isLoading: false,
            isError: false,
            refetch: jest.fn()
        });
        useStripeConnectStatus.mockReturnValue({
            data: {},
            isLoading: false,
            isFetching: false,
            isError: false
        });
        useAuthenticatedUser.mockReturnValue({ data: null });
        useRestaurant.mockReturnValue({ data: null });
        useDevices.mockReturnValue({ data: [] });
        usePaymentOptionsAuth.mockReturnValue({ data: [], isLoading: false });
        usePaymentTypes.mockReturnValue({ data: [], isLoading: false });
    });

    test('shows all provider/environment cards and opens the connector form', () => {
        render(<MerchantGatewaysSection />);

        const connectButtons = screen.getAllByRole('button', { name: 'gatewayConnect.connect' });
        expect(connectButtons).toHaveLength(8);
        fireEvent.click(connectButtons[0]);

        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(screen.getByText('CI · TEST')).toBeInTheDocument();
        expect(screen.getByLabelText('gatewayConnect.merchantWallet')).toBeInTheDocument();
        expect(screen.getByLabelText(/gatewayConnect\.connectorUrl/)).toBeInTheDocument();
        expect(screen.getByLabelText('gatewayConnect.connectorToken')).toHaveAttribute('type', 'password');
    });

    test('lets platform admins provide a target restaurant ID', () => {
        mockAuthStoreState.userRole = 'Platform Admin';
        render(<MerchantGatewaysSection />);

        expect(screen.getByText('gatewayConnect.mobileMoneyTitle')).toBeInTheDocument();
        fireEvent.click(screen.getAllByRole('button', { name: 'gatewayConnect.connect' })[0]);
        expect(screen.getByLabelText('gatewayConnect.adminRestaurantId')).toBeInTheDocument();
        expect(usePaymentGateways).toHaveBeenCalledWith({ enabled: false });
    });

    test('saves connector details for the restaurant and clears the token from the form', async () => {
        useAuthenticatedUser.mockReturnValue({ data: { Restaurant_id: 18 } });
        const refetch = jest.fn().mockResolvedValue({
            data: {
                configs: [{
                    country: 'CI',
                    provider: 'mtn',
                    environment: 'test',
                    enabled: false
                }]
            }
        });
        usePaymentGateways.mockReturnValue({
            data: { configs: [], providers: [] },
            isLoading: false,
            isError: false,
            refetch
        });
        render(<MerchantGatewaysSection />);

        fireEvent.click(screen.getAllByRole('button', { name: 'gatewayConnect.connect' })[0]);
        fireEvent.change(screen.getByLabelText('gatewayConnect.merchantWallet'), {
            target: { value: 'demo-ci-mtn' }
        });
        fireEvent.change(screen.getByLabelText(/gatewayConnect\.connectorUrl/), {
            target: { value: 'https://connector.example.com/' }
        });
        fireEvent.change(screen.getByLabelText('gatewayConnect.connectorToken'), {
            target: { value: 'secret-token' }
        });
        fireEvent.click(screen.getByRole('button', { name: 'gatewayConnect.saveConnector' }));

        await waitFor(() => expect(gatewayPaymentsApi.provisionConnector).toHaveBeenCalledWith(
            18,
            'CI',
            'mtn',
            'test',
            {
                merchant_account_id: 'demo-ci-mtn',
                connector_url: 'https://connector.example.com',
                connector_token: 'secret-token'
            }
        ));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(screen.queryByDisplayValue('secret-token')).not.toBeInTheDocument();
    });

    test('resolves the restaurant ID from the store profile', async () => {
        useRestaurant.mockReturnValue({ data: { Store_id: 68 } });
        usePaymentGateways.mockReturnValue({
            data: { configs: [], providers: [] },
            isLoading: false,
            isError: false,
            refetch: jest.fn().mockResolvedValue({ data: { configs: [] } })
        });
        render(<MerchantGatewaysSection />);

        fireEvent.click(screen.getAllByRole('button', { name: 'gatewayConnect.connect' })[0]);
        fireEvent.change(screen.getByLabelText('gatewayConnect.merchantWallet'), {
            target: { value: 'demo-ci-mtn' }
        });
        fireEvent.change(screen.getByLabelText(/gatewayConnect\.connectorUrl/), {
            target: { value: 'https://connector.example.com/' }
        });
        fireEvent.change(screen.getByLabelText('gatewayConnect.connectorToken'), {
            target: { value: 'secret-token' }
        });
        fireEvent.click(screen.getByRole('button', { name: 'gatewayConnect.saveConnector' }));

        await waitFor(() => expect(gatewayPaymentsApi.provisionConnector).toHaveBeenCalledWith(
            68,
            'CI',
            'mtn',
            'test',
            {
                merchant_account_id: 'demo-ci-mtn',
                connector_url: 'https://connector.example.com',
                connector_token: 'secret-token'
            }
        ));
    });

    test('allows platform admins to provision for the manually selected restaurant', async () => {
        mockAuthStoreState.userRole = 'Platform Admin';
        render(<MerchantGatewaysSection />);

        fireEvent.click(screen.getAllByRole('button', { name: 'gatewayConnect.connect' })[0]);
        fireEvent.change(screen.getByLabelText('gatewayConnect.adminRestaurantId'), {
            target: { value: '301' }
        });
        fireEvent.change(screen.getByLabelText('gatewayConnect.merchantWallet'), {
            target: { value: 'admin-wallet' }
        });
        fireEvent.change(screen.getByLabelText(/gatewayConnect\.connectorUrl/), {
            target: { value: 'https://connector.example.com/' }
        });
        fireEvent.change(screen.getByLabelText('gatewayConnect.connectorToken'), {
            target: { value: 'admin-token' }
        });
        fireEvent.click(screen.getByRole('button', { name: 'gatewayConnect.saveConnector' }));

        await waitFor(() => expect(gatewayPaymentsApi.provisionConnector).toHaveBeenCalledWith(
            '301',
            'CI',
            'mtn',
            'test',
            {
                merchant_account_id: 'admin-wallet',
                connector_url: 'https://connector.example.com',
                connector_token: 'admin-token'
            }
        ));
    });
});
