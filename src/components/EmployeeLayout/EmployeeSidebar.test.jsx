import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EmployeeSidebar from './EmployeeSidebar';
import useAuthStore from '../../store/authStore';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key) => ({
      'employeeSidebar.quickOrder': 'Quick order',
      'employeeSidebar.training': 'Employee tools',
      'employeeSidebar.teamChats': 'Team chats',
      'employeeSidebar.attendance': 'Attendance',
      'employeeSidebar.salesPerformance': 'Sales performance',
      'employeeSidebar.workShifts': 'Work shifts',
      'navigation.tables': 'Tables',
      'navigation.orders': 'Orders',
      'navigation.kitchen': 'Kitchen',
      'navigation.reservations': 'Reservations',
      'navigation.settings': 'Settings',
      'header.logout': 'Log out'
    }[key] || key)
  })
}));

jest.mock('../LanguageSelector/LanguageSelector', () => () => null);

describe('EmployeeSidebar permissions', () => {
  beforeEach(() => {
    useAuthStore.setState({
      user: { permissions: ['POS', 'Orders', 'Kitchen'] }
    });
  });

  test('shows only navigation sections granted to the signed-in employee', () => {
    render(
      <MemoryRouter>
        <EmployeeSidebar isSidebarOpen setIsSidebarOpen={jest.fn()} />
      </MemoryRouter>
    );

    expect(screen.getByRole('link', { name: 'Quick order' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Kitchen' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Orders' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Tables' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Reservations' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument();
  });
});
