import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Employee from './Employee';
import { useEmployeeCategories, useEmployeeStatistics } from '../../hooks/queries/useEmployee';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key, fallback) => fallback || key })
}));

jest.mock('../../hooks/queries/useEmployee', () => ({
  useEmployeeCategories: jest.fn(),
  useEmployeeStatistics: jest.fn(),
  useCreateEmployeeCategory: () => ({ isPending: false, mutateAsync: jest.fn() }),
  useUpdateEmployeeCategory: () => ({ isPending: false, mutateAsync: jest.fn() }),
  useDeactivateEmployeeCategory: () => ({ isPending: false, mutateAsync: jest.fn() })
}));

describe('Employee categories', () => {
  beforeEach(() => {
    useEmployeeCategories.mockReturnValue({
      data: [{
        _id: 'category-1',
        name: 'Floor Captain',
        role: 'floor_captain',
        description: 'Coordinates floor service.',
        active: true
      }],
      isLoading: false,
      isError: false
    });
    useEmployeeStatistics.mockReturnValue({
      data: { by_role: { floor_captain: { count: 5 } } }
    });
  });

  test('renders restaurant categories with live employee counts instead of hardcoded roles', () => {
    render(
      <MemoryRouter>
        <Employee />
      </MemoryRouter>
    );

    expect(screen.getByRole('button', { name: /Floor Captain/ })).toBeInTheDocument();
    expect(screen.getByText('Coordinates floor service.')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.queryByText('Managers')).not.toBeInTheDocument();
  });

  test('opens category management from the employee overview', () => {
    render(
      <MemoryRouter>
        <Employee />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Manage categories' }));
    expect(screen.getByRole('dialog', { name: 'Manage employee categories' })).toBeInTheDocument();
  });
});
