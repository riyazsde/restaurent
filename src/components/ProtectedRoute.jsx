import React, { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import { isRestaurantStaffAccount } from '../utils/employeePermissions';

const ProtectedRoute = ({ children, allowedRoles, requiredPanel }) => {
  const { isAuthenticated, isLoading, initAuth, userRole, user } = useAuthStore();
  const location = useLocation();

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    const signInPath = location.pathname === '/employee' || location.pathname.startsWith('/employee/')
      ? '/staff/signin'
      : '/signin';
    return <Navigate to={signInPath} state={{ from: location }} replace />;
  }

  const panelAccess = String(
    user?.panel_access
    || user?.panelAccess
    || user?.employee?.panel_access
    || user?.Employee?.panel_access
    || user?.Employee_id?.panel_access
    || ''
  ).toLowerCase();
  const isStaffAccount = isRestaurantStaffAccount(user, userRole);
  const hasPanelAccess = isStaffAccount
    && requiredPanel
    && (panelAccess === 'both' || panelAccess === requiredPanel);
  const isRoleAllowed = !allowedRoles || allowedRoles.includes(userRole);
  const isWrongEmployeePanel = isStaffAccount
    && requiredPanel
    && panelAccess !== 'both'
    && panelAccess !== requiredPanel;

  if ((!isRoleAllowed && !hasPanelAccess) || isWrongEmployeePanel) {
    if (isStaffAccount) {
      if (panelAccess === 'restaurant') return <Navigate to="/dashboard/home" replace />;
      if (panelAccess === 'employee') return <Navigate to="/employee" replace />;
      return <Navigate to="/employee/no-access" replace />;
    }
    return <Navigate to="/dashboard/home" replace />;
  }

  return children;
};

export default ProtectedRoute;
