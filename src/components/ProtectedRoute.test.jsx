import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import useAuthStore from '../store/authStore';

describe('ProtectedRoute panel access', () => {
    beforeEach(() => {
        useAuthStore.setState({
            isAuthenticated: true,
            isLoading: false,
            initAuth: jest.fn(),
            userRole: 'Employee',
            user: { panel_access: 'restaurant' }
        });
    });

    test('allows an employee with restaurant panel access into the restaurant panel', () => {
        render(
            <MemoryRouter initialEntries={['/dashboard/home']}>
                <Routes>
                    <Route
                        path="/dashboard/home"
                        element={(
                            <ProtectedRoute allowedRoles={['Restaurant', 'Admin']} requiredPanel="restaurant">
                                <div>Restaurant panel</div>
                            </ProtectedRoute>
                        )}
                    />
                    <Route path="/employee" element={<div>Employee app</div>} />
                </Routes>
            </MemoryRouter>
        );

        expect(screen.getByText('Restaurant panel')).toBeInTheDocument();
    });

    test('redirects an employee without restaurant access to their employee app', () => {
        useAuthStore.setState({ user: { panel_access: 'employee' } });

        render(
            <MemoryRouter initialEntries={['/dashboard/home']}>
                <Routes>
                    <Route
                        path="/dashboard/home"
                        element={(
                            <ProtectedRoute allowedRoles={['Restaurant', 'Admin']} requiredPanel="restaurant">
                                <div>Restaurant panel</div>
                            </ProtectedRoute>
                        )}
                    />
                    <Route
                        path="/employee"
                        element={(
                            <ProtectedRoute allowedRoles={['Employee']} requiredPanel="employee">
                                <div>Employee app</div>
                            </ProtectedRoute>
                        )}
                    />
                </Routes>
            </MemoryRouter>
        );

        expect(screen.getByText('Employee app')).toBeInTheDocument();
        expect(screen.queryByText('Restaurant panel')).not.toBeInTheDocument();
    });
});
