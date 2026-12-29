import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import CreateEmployee from './CreateEmployee';
import {
  useCreateEmployee,
  useEmployeeCategories,
  useJobRoles,
  useResendEmployeeInvitation
} from '../../hooks/queries/useEmployee';
import useAuthStore from '../../store/authStore';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, fallback, options) => {
      const translations = {
        'create.showPassword': 'Show password',
        'create.hidePassword': 'Hide password',
        'create.role': 'Employee Role',
        'create.sections.employeeInformation': 'Employee Information',
        'create.permissionOptions.pos': 'POS',
        'create.permissionOptions.orders': 'Orders',
        'create.permissionOptions.kitchen': 'Kitchen',
        'create.permissionOptions.users': 'Users',
        'create.permissionOptions.quickOrders': 'Quick Orders',
        'create.permissionOptions.tables': 'Tables',
        'create.permissionOptions.settings': 'Settings',
        'create.panelOptions.both': 'Both panels',
        'create.panelOptions.employee': 'Employee app only',
        'create.sendActivationEmail': 'Send account activation email',
        'create.temporaryPassword': 'Create temporary password',
        'create.save': 'Save Employee'
      };
      const text = translations[key] || fallback || key;
      return options ? text.replace('{{count}}', String(options.count)) : text;
    }
  })
}));

jest.mock('../../hooks/queries/useEmployee', () => ({
  useCreateEmployee: jest.fn(),
  useEmployeeCategories: jest.fn(),
  useJobRoles: jest.fn(),
  useResendEmployeeInvitation: jest.fn()
}));

describe('CreateEmployee', () => {
  beforeEach(() => {
    useAuthStore.setState({
      user: null,
      userRole: 'Restaurant'
    });
    useCreateEmployee.mockReturnValue({ isPending: false, mutate: jest.fn() });
    useResendEmployeeInvitation.mockReturnValue({ isPending: false, mutate: jest.fn() });
    useEmployeeCategories.mockReturnValue({
      data: [{ name: 'Barista', role: 'barista', active: true }],
      isLoading: false,
      isError: false
    });
    useJobRoles.mockReturnValue({
      data: [
        { name: 'Waiter', role: 'Waiter', active: true },
        { name: 'Chef', role: 'Chef', active: true },
        { name: 'Head Chef', role: 'Head Chef', active: true },
        { name: 'Sous Chef', role: 'Sous Chef', active: true },
        { name: 'Floor Captain', role: 'floor_captain', active: true },
        { name: 'Manager', role: 'Manager', active: true }
      ],
      isLoading: false,
      isError: false
    });
  });

  test('keeps form scrolling inside the employee create page', () => {
    const { container } = render(
      <MemoryRouter>
        <CreateEmployee />
      </MemoryRouter>
    );

    expect(container.firstChild).toHaveClass('h-full', 'min-h-0', 'overflow-y-auto');
  });

  test('returns to the employee overview from the create form', () => {
    const CurrentLocation = () => {
      const location = useLocation();
      return <output data-testid="location">{location.pathname}</output>;
    };

    render(
      <MemoryRouter initialEntries={['/dashboard/employee/create']}>
        <CreateEmployee />
        <CurrentLocation />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Back to Employees' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/dashboard/employee');
  });

  test('renders four step headers with the app brand colors', () => {
    render(
      <MemoryRouter>
        <CreateEmployee />
      </MemoryRouter>
    );

    expect(screen.getAllByText(/^[1-4]$/)).toHaveLength(4);
    expect(screen.getByRole('heading', { name: /Employee Information/ })).toHaveClass('bg-[#f7eaf8]');
    ['1', '2', '3', '4'].forEach((step) => {
      expect(screen.getByText(step, { selector: 'span' })).toHaveClass('bg-brand-accent');
    });
  });

  test('keeps the employee role list and role permissions tied to the API roles', () => {
    render(
      <MemoryRouter>
        <CreateEmployee />
      </MemoryRouter>
    );

    expect(screen.getByRole('option', { name: 'Floor Captain' })).toHaveValue('floor_captain');
    expect(screen.getByRole('option', { name: 'Barista' })).toHaveValue('barista');
    fireEvent.change(screen.getByRole('combobox', { name: /Employee Role/ }), {
      target: { value: 'Waiter' }
    });
    expect(screen.getByRole('checkbox', { name: 'Quick Orders' })).toBeChecked();
    expect(screen.getAllByRole('checkbox', { name: 'Settings' }).every((checkbox) => checkbox.checked)).toBe(true);
  });

  test('shows Kitchen under Employee App permissions for chef roles', () => {
    render(
      <MemoryRouter>
        <CreateEmployee />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByRole('combobox', { name: /Employee Role/ }), {
      target: { value: 'Sous Chef' }
    });

    const employeePermissions = screen.getByRole('group', { name: 'Employee App Permissions' });
    const restaurantPermissions = screen.getByRole('group', { name: 'Restaurant Panel Permissions' });
    expect(within(employeePermissions).getByRole('checkbox', { name: 'Kitchen' })).toBeChecked();
    expect(within(restaurantPermissions).queryByRole('checkbox', { name: 'Kitchen' })).not.toBeInTheDocument();
  });

  test('toggles both temporary password fields independently', () => {
    render(
      <MemoryRouter>
        <CreateEmployee />
      </MemoryRouter>
    );

    const passwordMethod = screen.getByRole('radio', { name: /Create temporary password/ });
    expect(passwordMethod).toBeChecked();
    fireEvent.click(passwordMethod);
    expect(passwordMethod).toBeChecked();
    const password = screen.getByLabelText(/Temporary Password/);
    const confirmPassword = screen.getByLabelText(/Confirm Password/);
    const showButtons = screen.getAllByRole('button', { name: 'Show password' });

    expect(password).toHaveAttribute('type', 'password');
    expect(confirmPassword).toHaveAttribute('type', 'password');
    fireEvent.click(showButtons[0]);
    expect(password).toHaveAttribute('type', 'text');
    expect(confirmPassword).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
    expect(confirmPassword).toHaveAttribute('type', 'text');
  });

  test('submits canonical permissions, inactive status, and a country-coded phone for invitation activation', () => {
    const createEmployee = jest.fn();
    useCreateEmployee.mockReturnValue({ isPending: false, mutate: createEmployee });
    render(
      <MemoryRouter>
        <CreateEmployee />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByRole('combobox', { name: /Employee Role/ }), {
      target: { value: 'floor_captain' }
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Phone country code' }), {
      target: { value: '+225' }
    });
    fireEvent.click(screen.getByRole('checkbox', { name: 'POS' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Orders' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Kitchen' }));
    fireEvent.change(screen.getByRole('textbox', { name: /First Name/ }), { target: { value: 'Mina' } });
    fireEvent.change(screen.getByRole('textbox', { name: /Last Name/ }), { target: { value: 'Patel' } });
    fireEvent.change(screen.getByRole('textbox', { name: /Email/ }), { target: { value: 'mina@example.com' } });
    fireEvent.change(screen.getByPlaceholderText('Enter phone number'), { target: { value: '0102030405' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Inactive' }));
    fireEvent.click(screen.getByRole('radio', { name: /Send account activation email/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Save Employee' }));

    expect(createEmployee).toHaveBeenCalledWith({
      first_name: 'Mina',
      last_name: 'Patel',
      email: 'mina@example.com',
      phone: '+225 0102030405',
      role: 'floor_captain',
      panel_access: 'both',
      permissions: ['pos', 'orders', 'kitchen'],
      Status: false
    });
  });

  test('sends a temporary password only when that sign-in option is selected', () => {
    const createEmployee = jest.fn();
    useCreateEmployee.mockReturnValue({ isPending: false, mutate: createEmployee });
    render(
      <MemoryRouter>
        <CreateEmployee />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByRole('combobox', { name: /Employee Role/ }), {
      target: { value: 'floor_captain' }
    });
    fireEvent.click(screen.getByRole('radio', { name: /Create temporary password/ }));
    fireEvent.change(screen.getByRole('textbox', { name: /First Name/ }), { target: { value: 'Mina' } });
    fireEvent.change(screen.getByRole('textbox', { name: /Last Name/ }), { target: { value: 'Patel' } });
    fireEvent.change(screen.getByRole('textbox', { name: /Email/ }), { target: { value: 'mina@example.com' } });
    fireEvent.change(screen.getByLabelText(/Temporary Password/), { target: { value: 'secret12' } });
    fireEvent.change(screen.getByLabelText(/Confirm Password/), { target: { value: 'secret12' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Employee' }));

    expect(createEmployee).toHaveBeenCalledWith(expect.objectContaining({
      password: 'secret12',
      panel_access: 'both'
    }));
    expect(createEmployee.mock.calls[0][0]).not.toHaveProperty('confirm_password');
  });

  test('offers to resend an activation invitation when delivery fails', () => {
    let createOptions;
    const createEmployee = jest.fn();
    useCreateEmployee.mockImplementation((options) => {
      createOptions = options;
      return { isPending: false, mutate: createEmployee };
    });
    const resendInvitation = jest.fn();
    useResendEmployeeInvitation.mockReturnValue({ isPending: false, mutate: resendInvitation });
    render(
      <MemoryRouter>
        <CreateEmployee />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByRole('combobox', { name: /Employee Role/ }), {
      target: { value: 'floor_captain' }
    });
    fireEvent.change(screen.getByRole('textbox', { name: /First Name/ }), { target: { value: 'Mina' } });
    fireEvent.change(screen.getByRole('textbox', { name: /Last Name/ }), { target: { value: 'Patel' } });
    fireEvent.change(screen.getByRole('textbox', { name: /Email/ }), { target: { value: 'mina@example.com' } });
    fireEvent.click(screen.getByRole('radio', { name: /Send account activation email/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Save Employee' }));

    act(() => createOptions.onSuccess({
      success: true,
      data: { employee_id: 45 },
      emailDelivery: { sent: false }
    }));
    fireEvent.click(screen.getByRole('button', { name: 'Resend invitation' }));

    expect(resendInvitation).toHaveBeenCalledWith(45);
  });

  test('hides Manager from managers and limits grants to their own permissions', () => {
    useAuthStore.setState({
      userRole: 'Employee',
      user: {
        role: 'Manager',
        permissions: ['employee_management', 'quick_orders', 'settings']
      }
    });
    const createEmployee = jest.fn();
    useCreateEmployee.mockReturnValue({ isPending: false, mutate: createEmployee });
    render(
      <MemoryRouter>
        <CreateEmployee />
      </MemoryRouter>
    );

    expect(screen.queryByRole('option', { name: 'Manager' })).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /Employee ID/ })).toHaveAttribute('readonly');
    expect(screen.getByRole('combobox', { name: /Branch assignment is not available/ })).toBeDisabled();
    fireEvent.change(screen.getByRole('combobox', { name: /Employee Role/ }), {
      target: { value: 'Waiter' }
    });
    expect(screen.getByRole('checkbox', { name: 'Quick Orders' })).toBeChecked();
    expect(screen.getAllByRole('checkbox', { name: 'Settings' }).every((checkbox) => checkbox.checked)).toBe(true);
    expect(screen.getByRole('checkbox', { name: 'Tables' })).toBeDisabled();
    fireEvent.change(screen.getByRole('textbox', { name: /First Name/ }), { target: { value: 'Mina' } });
    fireEvent.change(screen.getByRole('textbox', { name: /Last Name/ }), { target: { value: 'Patel' } });
    fireEvent.change(screen.getByRole('textbox', { name: /Email/ }), { target: { value: 'mina@example.com' } });
    fireEvent.click(screen.getByRole('radio', { name: /Send account activation email/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Save Employee' }));

    expect(createEmployee).toHaveBeenCalledWith(expect.objectContaining({
      role: 'Waiter',
      permissions: ['quick_orders', 'settings']
    }));
  });

  test('clears permissions outside the chosen panel before submitting', () => {
    const createEmployee = jest.fn();
    useCreateEmployee.mockReturnValue({ isPending: false, mutate: createEmployee });
    render(
      <MemoryRouter>
        <CreateEmployee />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByRole('combobox', { name: /Employee Role/ }), {
      target: { value: 'Waiter' }
    });
    fireEvent.click(screen.getByRole('radio', { name: 'Restaurant panel only' }));
    fireEvent.click(screen.getByRole('radio', { name: /Send account activation email/ }));
    fireEvent.change(screen.getByRole('textbox', { name: /First Name/ }), { target: { value: 'Ava' } });
    fireEvent.change(screen.getByRole('textbox', { name: /Last Name/ }), { target: { value: 'Lee' } });
    fireEvent.change(screen.getByRole('textbox', { name: /Email/ }), { target: { value: 'ava@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Employee' }));

    expect(createEmployee).toHaveBeenCalledWith(expect.objectContaining({
      panel_access: 'restaurant',
      permissions: ['reservations', 'settings']
    }));
  });
});
