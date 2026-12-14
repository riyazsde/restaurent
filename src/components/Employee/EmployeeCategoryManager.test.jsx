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

  test('updates a category using its API object ID', async () => {
    const updateCategory = jest.fn().mockResolvedValue({});
    useEmployeeCategories.mockReturnValue({
      data: [{ _id: 'category-object-id', name: 'Managers', description: '', active: true }],
      isLoading: false,
      isError: false
    });
    useUpdateEmployeeCategory.mockReturnValue({ mutateAsync: updateCategory, isPending: false });

    render(<EmployeeCategoryManager onClose={jest.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    fireEvent.change(screen.getByLabelText('Category name'), { target: { value: 'Floor Managers' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(updateCategory).toHaveBeenCalledWith({
        id: 'category-object-id',
        data: { name: 'Floor Managers', description: '' }
      });
    });
  });

  test('deactivates a category using its category_id alias', async () => {
    const deactivateCategory = jest.fn().mockResolvedValue({});
    useEmployeeCategories.mockReturnValue({
      data: [{ category_id: 'category-42', name: 'Managers', active: true }],
      isLoading: false,
      isError: false
    });
    useDeactivateEmployeeCategory.mockReturnValue({ mutateAsync: deactivateCategory, isPending: false });

    render(<EmployeeCategoryManager onClose={jest.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate' }));

    await waitFor(() => {
      expect(deactivateCategory).toHaveBeenCalledWith('category-42');
    });
  });

  test('does not offer edit or deactivate actions for categories without an API ID', () => {
    useEmployeeCategories.mockReturnValue({
      data: [{ role: 'Manager', name: 'Manager', active: true }],
      isLoading: false,
      isError: false
    });

    render(<EmployeeCategoryManager onClose={jest.fn()} />);

    expect(screen.getByText('System managed')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Deactivate' })).not.toBeInTheDocument();
  });
});
