import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CreateEmployee from './CreateEmployee';
import { useCreateEmployee } from '../../hooks/queries/useEmployee';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, fallback) => fallback || ({
      'create.showPassword': 'Show password',
      'create.hidePassword': 'Hide password'
    }[key] || key)
  })
}));

jest.mock('../../hooks/queries/useEmployee', () => ({
  useCreateEmployee: jest.fn()
}));

describe('CreateEmployee password visibility', () => {
  beforeEach(() => {
    useCreateEmployee.mockReturnValue({ isPending: false, mutate: jest.fn() });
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
});
