import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { toast } from 'react-toastify';
import { useRestaurant } from '../../hooks/queries/usePos';
import {
    useGenerateCategorySlots,
    useGetGeneratedSlotsMutation,
    useSaveAvailability
} from '../../hooks/queries/useReservations';
import RestaurantAvailabilityTab from './RestaurantAvailabilityTab';

jest.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key) => key })
}));

jest.mock('react-toastify', () => ({
    toast: { success: jest.fn(), error: jest.fn() }
}));

jest.mock('../../hooks/queries/usePos', () => ({
    useRestaurant: jest.fn()
}));

jest.mock('../../hooks/queries/useReservations', () => ({
    useGenerateCategorySlots: jest.fn(),
    useGetGeneratedSlotsMutation: jest.fn(),
    useSaveAvailability: jest.fn()
}));

describe('RestaurantAvailabilityTab working hours', () => {
    const mutateAsync = jest.fn();
    const refetch = jest.fn();

    beforeEach(() => {
        jest.clearAllMocks();
        useRestaurant.mockReturnValue({
            data: {
                store_name: 'Test Restaurant',
                address: '1 Main Street',
                email: 'owner@example.com',
                phone: '123456789',
                currency: 'USD',
                working_days: ['Monday'],
                opening_time: '09:00 AM',
                closing_time: '10:00 PM'
            },
            isLoading: false,
            isError: false,
            refetch
        });
        useSaveAvailability.mockReturnValue({ mutateAsync, isPending: false });
        useGenerateCategorySlots.mockReturnValue({ mutateAsync: jest.fn(), isPending: false });
        useGetGeneratedSlotsMutation.mockReturnValue({ mutateAsync: jest.fn() });
    });

    const renderTab = () => render(<RestaurantAvailabilityTab />);

    test('accepts a closing time after midnight and shows the next-day hint', async () => {
        mutateAsync.mockResolvedValue({ success: true });
        renderTab();

        fireEvent.change(screen.getByLabelText('availability.fields.openingTime'), {
            target: { value: '09:00' }
        });
        fireEvent.change(screen.getByLabelText('availability.fields.closingTime'), {
            target: { value: '02:00' }
        });

        expect(screen.getByRole('status')).toHaveTextContent('availability.closesNextDay');
        fireEvent.click(screen.getByRole('button', { name: 'availability.save' }));

        await waitFor(() => {
            expect(mutateAsync).toHaveBeenCalledWith(expect.objectContaining({
                opening_time: '09:00 AM',
                closing_time: '02:00 AM'
            }));
        });
        expect(toast.error).not.toHaveBeenCalled();
    });

    test('rejects equal opening and closing times', () => {
        renderTab();

        fireEvent.change(screen.getByLabelText('availability.fields.openingTime'), {
            target: { value: '09:00' }
        });
        fireEvent.change(screen.getByLabelText('availability.fields.closingTime'), {
            target: { value: '09:00' }
        });
        fireEvent.click(screen.getByRole('button', { name: 'availability.save' }));

        expect(toast.error).toHaveBeenCalledWith('availability.invalidHours');
        expect(mutateAsync).not.toHaveBeenCalled();
    });
});
