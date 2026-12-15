import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import MerchantGatewaysSection from './MerchantGatewaysSection';
import { useMerchantPaymentConfigs, usePaymentGateways, useStripeConnectStatus } from '../../hooks/queries/usePaymentIntegrations';
import { useRestaurant } from '../../hooks/queries/usePos';
import { useDevices } from '../../hooks/queries/useDevices';
import { usePaymentOptionsAuth, usePaymentTypes } from '../../hooks/queries/usePaymentTypes';

jest.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key) => key })
}));

jest.mock('react-router-dom', () => ({
    ...jest.requireActual('react-router-dom'),
    useNavigate: () => jest.fn()
}));

jest.mock('@tanstack/react-query', () => ({
    useMutation: () => ({
        isPending: false,
        mutate: jest.fn(),
        mutateAsync: jest.fn()
    }),
    useQueryClient: () => ({ invalidateQueries: jest.fn() })
}));

jest.mock('react-toastify', () => ({
    toast: { success: jest.fn(), error: jest.fn() }
}));

jest.mock('../../store/authStore', () => ({
    __esModule: true,
    default: (selector) => selector({ userRole: 'Restaurant Owner' })
}));

jest.mock('../../hooks/queries/usePaymentIntegrations', () => ({
    useMerchantPaymentConfigs: jest.fn(),
    useSaveMerchantPaymentConfig: () => ({ isPending: false, mutateAsync: jest.fn() }),
    usePaymentGateways: jest.fn(),
    useStripeConnectStatus: jest.fn()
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
        useMerchantPaymentConfigs.mockReturnValue({ data: [] });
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
        useRestaurant.mockReturnValue({ data: null });
        useDevices.mockReturnValue({ data: [] });
        usePaymentOptionsAuth.mockReturnValue({ data: [], isLoading: false });
        usePaymentTypes.mockReturnValue({ data: [], isLoading: false });
    });

    test('offers Connect for unconfigured gateways and opens selected gateway details', () => {
        render(<MerchantGatewaysSection />);

        const connectButtons = screen.getAllByRole('button', { name: 'gatewayConnect.connect' });
        expect(connectButtons.length).toBeGreaterThan(0);
        fireEvent.click(connectButtons[0]);

        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(screen.getByText('CI · TEST')).toBeInTheDocument();
        expect(screen.getByText('gatewayConnect.connectDetailsInstructions')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'gatewayConnect.refreshGatewayStatus' })).toBeInTheDocument();
    });
});
