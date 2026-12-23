import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AdminLayout from './AdminLayout';

const mockUseLocation = jest.fn();
let mockAuthState;

jest.mock('../assets/Vector (89).svg', () => 'mock-menu-icon.svg');
jest.mock('../assets/icon (16).svg', () => 'mock-settings-icon.svg');

jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key, options) => typeof options === 'string' ? options : options?.defaultValue || key
    })
}));

jest.mock('react-router-dom', () => {
    const ReactModule = require('react');
    return {
        Link: ReactModule.forwardRef(({ to, children, onClick, ...props }, ref) => (
            <a
                href={to}
                ref={ref}
                {...props}
                onClick={event => {
                    event.preventDefault();
                    onClick?.(event);
                }}
            >
                {children}
            </a>
        )),
        Outlet: () => <div>Page content</div>,
        useLocation: () => mockUseLocation(),
        useNavigate: () => jest.fn()
    };
});

jest.mock('@tanstack/react-query', () => ({
    useQuery: () => ({ data: [], isFetching: false, isError: false })
}));

jest.mock('../../hooks/queries/useNotifications', () => ({
    useNotifications: () => ({ data: [] })
}));

jest.mock('../LanguageSelector/LanguageSelector', () => () => <div />);

jest.mock('../../hooks/queries/useAuth', () => ({
    useLogout: () => ({ mutateAsync: jest.fn() })
}));

jest.mock('../../store/authStore', () => ({
    __esModule: true,
    default: () => mockAuthState
}));

jest.mock('../../store/searchStore', () => ({
    __esModule: true,
    default: () => ({
        searchQuery: '',
        setSearchQuery: jest.fn(),
        searchPlaceholder: 'Search...',
        clearSearch: jest.fn()
    })
}));

jest.mock('../../api/restaurant.api', () => ({
    __esModule: true,
    default: { search: jest.fn() }
}));

describe('AdminLayout primary navigation accessibility', () => {
    const originalWidth = window.innerWidth;

    beforeEach(() => {
        Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
        mockUseLocation.mockReturnValue({ pathname: '/dashboard/home' });
        mockAuthState = {
            logout: jest.fn(),
            user: { Role_id: { role_name: 'Restaurant' } },
            userRole: 'Restaurant',
            setLoading: jest.fn()
        };
    });

    afterEach(() => {
        Object.defineProperty(window, 'innerWidth', { configurable: true, value: originalWidth });
    });

    it('supports keyboard opening, link traversal, focus wrapping, Escape, and focus return on mobile', () => {
        const { container } = render(<AdminLayout />);

        const toggle = screen.getAllByRole('button', { name: 'Open primary navigation' })[0];
        const nav = container.querySelector('nav[aria-label="Primary navigation"]');
        expect(nav).toHaveAttribute('aria-hidden', 'true');
        expect(nav.querySelector('a')).toHaveAttribute('tabindex', '-1');

        fireEvent.click(toggle);

        const links = container.querySelectorAll('#primary-sidebar a');
        expect(screen.getByRole('dialog', { name: 'Primary navigation' })).toHaveAttribute('aria-modal', 'true');
        expect(document.activeElement).toBe(links[0]);

        userEvent.tab();
        expect(document.activeElement).toBe(links[1]);

        links[links.length - 1].focus();
        fireEvent.keyDown(links[links.length - 1], { key: 'Tab' });
        expect(document.activeElement).toBe(
            screen.getByRole('button', { name: 'Close navigation drawer' })
        );

        fireEvent.keyDown(document, { key: 'Escape' });
        expect(nav).toHaveAttribute('aria-hidden', 'true');
        expect(toggle).toHaveAttribute('aria-expanded', 'false');
        expect(document.activeElement).toBe(toggle);
    });

    it('closes the mobile drawer after selecting a destination', () => {
        const { container } = render(<AdminLayout />);
        fireEvent.click(screen.getAllByRole('button', { name: 'Open primary navigation' })[0]);
        fireEvent.click(screen.getByRole('link', { name: 'navigation.orders' }));

        expect(container.querySelector('nav[aria-label="Primary navigation"]'))
            .toHaveAttribute('aria-hidden', 'true');
    });

    it('keeps POS selected in the sidebar while visiting bar routes', () => {
        mockUseLocation.mockReturnValue({ pathname: '/dashboard/bar' });

        const { container } = render(<AdminLayout />);

        expect(container.querySelector('#primary-sidebar a[href="/dashboard/pos"]'))
            .toHaveAttribute('aria-current', 'page');
        expect(container.querySelector('#primary-sidebar a[href="/dashboard/home"]'))
            .not.toHaveAttribute('aria-current');
    });

    it('keeps routed content scrolling inside the dashboard viewport', () => {
        render(<AdminLayout />);

        expect(screen.getByRole('main')).toHaveClass('min-h-0', 'overflow-y-auto');
    });

    it('lets the employee create page own its scroll area', () => {
        mockUseLocation.mockReturnValue({ pathname: '/dashboard/employee/create' });

        const { container } = render(<AdminLayout />);

        expect(container.firstChild).toHaveClass('fixed', 'inset-0', 'overflow-hidden');
        expect(screen.getByRole('main')).toHaveClass('overflow-hidden');
        expect(screen.getByRole('main')).not.toHaveClass('overflow-y-auto');
    });

    it('shows restaurant navigation links only for the staff member explicit permissions', () => {
        Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 });
        mockAuthState = {
            ...mockAuthState,
            userRole: 'Employee',
            user: {
                account_type: 'employee',
                panel_access: 'restaurant',
                permissions: ['dashboard', 'reports', 'inventory']
            }
        };

        render(<AdminLayout />);

        expect(screen.getByRole('link', { name: 'navigation.dashboard' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'navigation.reports' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'navigation.inventory' })).toBeInTheDocument();
        expect(screen.queryByRole('link', { name: 'navigation.employee' })).not.toBeInTheDocument();
    });

    it('provides a visible close control and closes on backdrop click at 390px', () => {
        const { container } = render(<AdminLayout />);
        const toggle = screen.getAllByRole('button', { name: 'Open primary navigation' })[0];
        const nav = container.querySelector('nav[aria-label="Primary navigation"]');

        fireEvent.click(toggle);

        const closeButton = screen.getByRole('button', { name: 'Close navigation drawer' });
        expect(closeButton).toBeVisible();
        fireEvent.click(closeButton);
        expect(nav).toHaveAttribute('aria-hidden', 'true');
        expect(document.activeElement).toBe(toggle);

        fireEvent.click(toggle);
        fireEvent.click(container.querySelector('.mobile-sidebar-backdrop'));
        expect(nav).toHaveAttribute('aria-hidden', 'true');
        expect(document.activeElement).toBe(toggle);
    });
});
