import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import CreateEmployee from './CreateEmployee';
import { useCreateEmployee, useEmployeeCategories } from '../../hooks/queries/useEmployee';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, fallback) => fallback || ({
      'create.showPassword': 'Show password',
      'create.hidePassword': 'Hide password'
    }[key] || key)
  })
}));

jest.mock('../../hooks/queries/useEmployee', () => ({
  useCreateEmployee: jest.fn(),
  useEmployeeCategories: jest.fn()
}));

describe('CreateEmployee password visibility', () => {
  beforeEach(() => {
    useCreateEmployee.mockReturnValue({ isPending: false, mutate: jest.fn() });
    useEmployeeCategories.mockReturnValue({
      data: [{ _id: 'category-1', name: 'Floor Captain', role: 'floor_captain', active: true }],
      isLoading: false,
      isError: false
    });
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

  test('toggles password visibility independently for both password inputs', () => {
    const { container } = render(
      <MemoryRouter>
        <CreateEmployee />
      </MemoryRouter>
    );

    const password = container.querySelector('[name="password"]');
    const confirmPassword = container.querySelector('[name="confirm_password"]');
    const showButtons = screen.getAllByRole('button', { name: 'Show password' });

    expect(password).toHaveAttribute('type', 'password');
    expect(confirmPassword).toHaveAttribute('type', 'password');

    fireEvent.click(showButtons[0]);
    expect(password).toHaveAttribute('type', 'text');
    expect(confirmPassword).toHaveAttribute('type', 'password');

    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
    expect(confirmPassword).toHaveAttribute('type', 'text');

    fireEvent.click(screen.getAllByRole('button', { name: 'Hide password' })[0]);
    expect(password).toHaveAttribute('type', 'password');
    expect(confirmPassword).toHaveAttribute('type', 'text');
  });

  test('submits the stable category role and every selected permission', () => {
    const createEmployee = jest.fn();
    useCreateEmployee.mockReturnValue({ isPending: false, mutate: createEmployee });
    const { container } = render(
      <MemoryRouter>
        <CreateEmployee />
      </MemoryRouter>
    );

    const roleSelect = screen.getByRole('combobox', { name: 'Role' });
    expect(screen.getByRole('option', { name: 'Floor Captain' })).toHaveValue('floor_captain');

    fireEvent.change(roleSelect, { target: { value: 'floor_captain' } });
    expect(roleSelect).toHaveValue('floor_captain');
    fireEvent.click(screen.getByRole('checkbox', { name: 'POS' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Orders' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Kitchen' }));
    fireEvent.change(container.querySelector('[name="first_name"]'), { target: { value: 'Mina' } });
    fireEvent.change(container.querySelector('[name="last_name"]'), { target: { value: 'Patel' } });
    fireEvent.change(container.querySelector('[name="email"]'), { target: { value: 'mina@example.com' } });
    fireEvent.change(container.querySelector('[name="password"]'), { target: { value: 'secret12' } });
    fireEvent.change(container.querySelector('[name="confirm_password"]'), { target: { value: 'secret12' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(createEmployee).toHaveBeenCalledWith(expect.objectContaining({
      role: 'floor_captain',
      permissions: ['POS', 'Orders', 'Kitchen']
    }));
  });
});
