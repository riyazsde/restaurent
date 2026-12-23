import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
    useDeleteEmployee,
    useEmployeeDetails,
    useEmployeePerformance,
    useUpdateEmployee
} from '../../hooks/queries/useEmployee';
import { useRestaurant } from '../../hooks/queries/usePos';
import Performance from './Performance';

jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key, fallback, options) => {
            const text = ({
                'performance.labels.email': 'Email',
                'performance.labels.phone': 'Phone',
                'performance.labels.role': 'Role',
                'performance.labels.responsibility': 'Responsibility',
                'performance.permissionGroups.restaurant': 'Restaurant panel',
                'performance.permissionGroups.employee': 'Employee app',
                'performance.permissionGroups.shared': 'Shared access',
                'performance.permissionGroups.other': 'Other permissions',
                'create.permissionOptions.dashboard': 'Dashboard',
                'create.permissionOptions.pos': 'POS',
                'create.permissionOptions.orders': 'Orders',
                'create.permissionOptions.kitchen': 'Kitchen',
                'create.permissionOptions.quickOrders': 'Quick Orders',
                'create.permissionOptions.reservations': 'Reservations'
            }[key] || fallback || key);
            return options
                ? text.replace('{{field}}', options.field || '')
                : text;
        }
    })
}));

jest.mock('react-toastify', () => ({
    toast: { success: jest.fn(), error: jest.fn() }
}));

jest.mock('../../hooks/queries/useEmployee', () => ({
    useDeleteEmployee: jest.fn(),
    useEmployeeDetails: jest.fn(),
    useEmployeePerformance: jest.fn(),
    useUpdateEmployee: jest.fn()
}));

jest.mock('../../hooks/queries/usePos', () => ({
    useRestaurant: () => ({ data: { currency: 'USD' } })
}));

const CurrentLocation = () => {
    const location = useLocation();
    return <output data-testid="location">{location.pathname}</output>;
};

describe('Employee details', () => {
    const mutateAsync = jest.fn();
    const refetch = jest.fn();

    beforeEach(() => {
        jest.clearAllMocks();
        useEmployeeDetails.mockReturnValue({
            data: {
                    Employee_id: 24,
                    employee_id: 24,
                first_name: 'Aarav',
                last_name: 'Demo',
                email: 'aarav@example.com',
                phone: '1234567890',
                role: 'Manager',
                responsibility: 'Operations',
                permissions: ['POS', 'Orders']
            },
            isLoading: false,
            refetch
        });
        useEmployeePerformance.mockReturnValue({ data: null, isLoading: false });
        useDeleteEmployee.mockReturnValue({ mutate: jest.fn(), isPending: false });
        useUpdateEmployee.mockReturnValue({ mutateAsync, isPending: false });
    });

    const renderDetails = () => render(
        <MemoryRouter initialEntries={['/dashboard/employee/24']}>
            <Routes>
                <Route path="/dashboard/employee/:id" element={<Performance />} />
            </Routes>
            <CurrentLocation />
        </MemoryRouter>
    );

    test('renders permissions returned by the employee details API', () => {
        renderDetails();

        expect(screen.getByText('Permissions')).toBeInTheDocument();
        expect(screen.getByText('POS')).toBeInTheDocument();
        expect(screen.getByText('Orders')).toBeInTheDocument();
    });

    test('groups the employee permissions shown on the details page by panel', () => {
        useEmployeeDetails.mockReturnValue({
            data: {
                Employee_id: 24,
                first_name: 'Aarav',
                last_name: 'Demo',
                permissions: ['dashboard', 'orders', 'quick_orders', 'reservations']
            },
            isLoading: false,
            refetch
        });
        renderDetails();

        const restaurantGroup = screen.getByRole('region', { name: 'Restaurant panel' });
        const employeeGroup = screen.getByRole('region', { name: 'Employee app' });
        const sharedGroup = screen.getByRole('region', { name: 'Shared access' });
        expect(within(restaurantGroup).getByText('Dashboard')).toBeInTheDocument();
        expect(within(restaurantGroup).getByText('Orders')).toBeInTheDocument();
        expect(within(employeeGroup).getByText('Quick Orders')).toBeInTheDocument();
        expect(within(sharedGroup).getByText('Reservations')).toBeInTheDocument();
    });

    test('separates editable permissions by restaurant, employee, and shared access', () => {
        useEmployeeDetails.mockReturnValue({
            data: {
                Employee_id: 24,
                first_name: 'Aarav',
                last_name: 'Demo',
                permissions: ['POS', 'quick_orders', 'reservations']
            },
            isLoading: false,
            refetch
        });
        renderDetails();

        fireEvent.click(screen.getByRole('button', { name: 'Edit employee' }));

        const restaurantGroup = screen.getByRole('group', { name: 'Restaurant panel' });
        const employeeGroup = screen.getByRole('group', { name: 'Employee app' });
        const sharedGroup = screen.getByRole('group', { name: 'Shared access' });
        expect(within(restaurantGroup).getByRole('checkbox', { name: 'POS' })).toBeChecked();
        expect(within(employeeGroup).getByRole('checkbox', { name: 'Quick Orders' })).toBeChecked();
        expect(within(sharedGroup).getByRole('checkbox', { name: 'Reservations' })).toBeChecked();
    });

    test('saves edited employee details and permissions with the API employee ID key', async () => {
        mutateAsync.mockResolvedValue({ success: true });
        renderDetails();

        fireEvent.click(screen.getByRole('button', { name: 'Edit employee' }));
        fireEvent.change(screen.getByRole('textbox', { name: 'Email' }), {
            target: { value: 'updated@example.com' }
        });
        fireEvent.click(screen.getByRole('checkbox', { name: 'Kitchen' }));
        fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

        await waitFor(() => {
            expect(mutateAsync).toHaveBeenCalledWith({
                Employee_id: 24,
                first_name: 'Aarav',
                last_name: 'Demo',
                email: 'updated@example.com',
                phone: '1234567890',
                role: 'Manager',
                responsibility: 'Operations',
                permissions: ['pos', 'orders', 'kitchen']
            });
        });
        expect(refetch).toHaveBeenCalled();
        expect(toast.success).toHaveBeenCalledWith('Employee details updated.');
    });
});
