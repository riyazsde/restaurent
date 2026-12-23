import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import {
  EmployeePermissionGuard,
  RestaurantPermissionGuard
} from './EmployeeAccessRoutes';
import useAuthStore from '../../store/authStore';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key, fallback) => fallback || key })
}));

describe('EmployeePermissionGuard', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: { permissions: ['Orders'] } });
  });

  test('blocks direct navigation to a section without its permission', () => {
    render(
      <MemoryRouter initialEntries={['/employee/quick-order']}>
        <Routes>
          <Route path="/employee/quick-order" element={(
            <EmployeePermissionGuard permission="POS">
              <div>POS section</div>
            </EmployeePermissionGuard>
          )} />
          <Route path="/employee/no-access" element={<div>No access</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.queryByText('POS section')).not.toBeInTheDocument();
    expect(screen.getByText('No access')).toBeInTheDocument();
  });

  test('blocks direct restaurant-panel navigation without the explicit permission', () => {
    useAuthStore.setState({
      userRole: 'Employee',
      user: {
        account_type: 'employee',
        panel_access: 'restaurant',
        permissions: ['dashboard', 'reports']
      }
    });

    render(
      <MemoryRouter initialEntries={['/dashboard/employee']}>
        <Routes>
          <Route path="/dashboard/employee" element={(
            <RestaurantPermissionGuard permission="employee_management">
              <div>Staff management</div>
            </RestaurantPermissionGuard>
          )} />
          <Route path="/dashboard/access-denied" element={<div>Access denied</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.queryByText('Staff management')).not.toBeInTheDocument();
    expect(screen.getByText('Access denied')).toBeInTheDocument();
  });
});
