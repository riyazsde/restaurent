import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import EmployeeCategoryManager from './EmployeeCategoryManager';
import {
  useCreateEmployeeCategory,
  useDeactivateEmployeeCategory,
  useEmployeeCategories,
  useUpdateEmployeeCategory
} from '../../hooks/queries/useEmployee';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key, fallback) => fallback || key })
}));

jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn() }
}));

jest.mock('../../hooks/queries/useEmployee', () => ({
  useCreateEmployeeCategory: jest.fn(),
  useDeactivateEmployeeCategory: jest.fn(),
  useEmployeeCategories: jest.fn(),
  useUpdateEmployeeCategory: jest.fn()
}));

describe('EmployeeCategoryManager', () => {
  beforeEach(() => {
    useEmployeeCategories.mockReturnValue({ data: [], isLoading: false, isError: false });
    useCreateEmployeeCategory.mockReturnValue({ mutateAsync: jest.fn().mockResolvedValue({}), isPending: false });
    useUpdateEmployeeCategory.mockReturnValue({ mutateAsync: jest.fn().mockResolvedValue({}), isPending: false });
    useDeactivateEmployeeCategory.mockReturnValue({ mutateAsync: jest.fn().mockResolvedValue({}), isPending: false });
  });

  test('creates a category with its display name and description', async () => {
    const createCategory = jest.fn().mockResolvedValue({});
    useCreateEmployeeCategory.mockReturnValue({ mutateAsync: createCategory, isPending: false });

    render(<EmployeeCategoryManager onClose={jest.fn()} />);
    fireEvent.change(screen.getByLabelText('Category name'), { target: { value: 'Floor Captain' } });
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Coordinates floor service.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add category' }));

    await waitFor(() => {
      expect(createCategory).toHaveBeenCalledWith({
        name: 'Floor Captain',
        description: 'Coordinates floor service.'
      });
    });
  });
});
