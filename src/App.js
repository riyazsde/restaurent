import { useEffect } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import ProtectedRoute from './components/ProtectedRoute';
import PublicRoute from './components/PublicRoute';
import useLanguageStore from './store/languageStore';
import useAuthStore from './store/authStore';

import Register from './components/Register'
import Signin from './components/Signin'
import LandingPage from './components/LandingPage'
import PublicInfoPage from './components/PublicInfoPage'
import Forget from './components/Forget/Forget'
import VerifyOtp from './components/Forget/VerifyOtp'
import AdminLayout from './components/AdminLayout/AdminLayout'
import Dashboard from './components/AdminLayout/Dashboard'
import Pos from './components/POS/Pos'
import BarManagement from './components/Bar/BarManagement';
import BarTabsView from './components/Bar/BarTabsView';
import Orders from './components/Orders/Orders';
import Kitchen from './components/Kitchen/Kitchen'
import FloorPlan from './components/FloorPlan/FloorPlan'
import EditTables from './components/FloorPlan/EditTables';
import Floor1 from './components/FloorPlan/Floor1'
import Generate from './components/FloorPlan/Generate'
import CreatePlan from './components/FloorPlan/CreatePlan'
import Reservations from './components/Reservations/Reservations';
import Customers from './components/Customers/Customers';
import CustomerDetails from './components/Customers/CustomerDetails'
import Invoice from './components/Invoice/Invoice'
import Invoice2 from './components/Invoice/Invoice2'
import FeedbackDashboard from './components/Feedback/FeedbackDashboard'
import Employee from './components/Employee/Employee'
import CreateEmployee from './components/Employee/CreateEmployee'
import Manager from './components/Employee/Manager';
import Performance from './components/Employee/Performance';
import Reports from './components/Reports/Reports'
import Settings from './components/Settings/Settings'
import TablesTab from './components/Settings/TablesTab'
import MenuItemsTab from './components/Settings/MenuItemsTab'
import RecipeManagementTab from './components/Settings/Recipe/RecipeManagementTab'
import InventoryManagementTab from './components/Settings/Inventory/InventoryManagementTab'
import Promotions from './components/CouponManagement/Promotions'
import LoyaltyPrograms from './components/CouponManagement/LoyaltyPrograms'
import ContactSupport from './components/Support/ContactSupport'
import CreateSupportTicket from './components/Support/CreateSupportTicket'
import SupportTickets from './components/Support/SupportTickets'
import SupportTicketDetail from './components/Support/SupportTicketDetail'
import NotificationList from './components/Notifications/Notifications'
import MyDevices from './components/MyDevices/MyDevices'
import MyProfile from './components/Profile/MyProfile'
import Language from './components/Language/Language'
import CreateMenuItem from './components/Menu/CreateMenuItem'
import EmployeeLayout from './components/EmployeeLayout/EmployeeLayout'
import {
  EmployeeHomeRedirect,
  EmployeeNoAccess,
  EmployeePermissionGuard,
  RestaurantPanelAccessDenied,
  RestaurantPermissionGuard
} from './components/EmployeeLayout/EmployeeAccessRoutes'
import EmployeeQuickOrder from './components/EmployeeDashboard/EmployeeQuickOrder'
import EmployeeTable from './components/EmployeeDashboard/EmployeeTable'
import EmployeeOrderHistory from './components/EmployeeDashboard/EmployeeOrderHistory'
import EmployeeReservations from './components/EmployeeDashboard/EmployeeReservations'
import EmployeeTeamChats from './components/EmployeeDashboard/EmployeeTeamChats'
import EmployeeAttendance from './components/EmployeeDashboard/EmployeeAttendance'
import EmployeeSalesPerformance from './components/EmployeeDashboard/EmployeeSalesPerformance'
import EmployeeWorkShifts from './components/EmployeeDashboard/EmployeeWorkShifts'
import EmployeeSettings from './components/EmployeeDashboard/EmployeeSettings'
import StripePaymentReturn from './components/Payment/StripePaymentReturn';
import SubscriptionPaymentResult from './components/Payment/SubscriptionPaymentResult';

const restaurantPermissionPage = (permission, page) => (
  <RestaurantPermissionGuard permission={permission}>{page}</RestaurantPermissionGuard>
);

const App = () => {
  const { initLanguage } = useLanguageStore();
  const { initAuth } = useAuthStore();

  // Initialize auth and language on app mount
  useEffect(() => {
    initAuth();
    initLanguage();
  }, [initAuth, initLanguage]);

  return (
    <>
      <ToastContainer
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
      />
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/features" element={<PublicInfoPage />} />
        <Route path="/subscriptions" element={<PublicInfoPage />} />
        <Route path="/contact-us" element={<PublicInfoPage />} />
        <Route path="/how-it-works" element={<PublicInfoPage />} />
        <Route path="/about-us" element={<PublicInfoPage />} />
        <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
        <Route path="/signin" element={<PublicRoute><Signin role="Restaurant" /></PublicRoute>} />
        <Route path="/staff/signin" element={<PublicRoute><Signin role="Employee" /></PublicRoute>} />
        <Route path="/admin/signin" element={<PublicRoute><Signin role="Admin" /></PublicRoute>} />
        <Route path="/forget" element={<Forget />} />
        <Route path="/verifyotp" element={<VerifyOtp />} />
        <Route path="/payment/success" element={<StripePaymentReturn />} />
        <Route path="/payment/cancel" element={<StripePaymentReturn />} />
        <Route path="/signup/payment-result" element={<SubscriptionPaymentResult />} />

        {/* Protected Routes */}
        <Route path="/dashboard" element={<ProtectedRoute allowedRoles={['Restaurant', 'Admin']} requiredPanel="restaurant"><AdminLayout /></ProtectedRoute>}>
          <Route index element={<Navigate to="home" replace />} />

          <Route path="home" element={restaurantPermissionPage('dashboard', <Dashboard />)} />
          <Route path="pos" element={restaurantPermissionPage('pos', <Pos />)} />
          <Route path="bar" element={restaurantPermissionPage('pos', <BarManagement />)} />
          <Route path="bar-tabs" element={restaurantPermissionPage('pos', <BarTabsView />)} />
          <Route path="orders" element={restaurantPermissionPage('orders', <Orders />)} />
          <Route path="kitchen" element={restaurantPermissionPage('kitchen', <Kitchen />)} />
          <Route path="floorplan" element={restaurantPermissionPage('floor_plan', <FloorPlan />)} />
          <Route path="floorplan/edit" element={restaurantPermissionPage('floor_plan', <EditTables />)} />
          <Route path="floorplan/edit/floor1" element={restaurantPermissionPage('floor_plan', <Floor1 />)} />
          <Route path="floorplan/edit/floor1/generate" element={restaurantPermissionPage('floor_plan', <Generate />)} />
          <Route path="floorplan/create" element={restaurantPermissionPage('floor_plan', <CreatePlan />)} />
          <Route path="floorplan/edit/floor1/generate/createplan" element={restaurantPermissionPage('floor_plan', <CreatePlan />)} />
          <Route path="reservations" element={restaurantPermissionPage('reservations', <Reservations />)} />
          <Route path="customers" element={restaurantPermissionPage('customers', <Customers />)} />
          <Route path="customers/customerdetails" element={restaurantPermissionPage('customers', <CustomerDetails />)} />
          <Route path="invoice" element={restaurantPermissionPage('invoices', <Invoice2 />)} />
          <Route path="feedback" element={restaurantPermissionPage('reports', <FeedbackDashboard />)} />
          <Route path="employee" element={restaurantPermissionPage('employee_management', <Employee />)} />
          <Route path="employee/create" element={restaurantPermissionPage('employee_management', <CreateEmployee />)} />
          <Route path="employee/list" element={restaurantPermissionPage('employee_management', <Manager />)} />
          <Route path="employee/:id" element={restaurantPermissionPage('employee_management', <Performance />)} />
          <Route path="reports" element={restaurantPermissionPage('reports', <Reports />)} />
          <Route path="settings" element={restaurantPermissionPage('settings', <Settings />)} />
          <Route path="tables" element={restaurantPermissionPage('tables', <TablesTab />)} />
          <Route path="table" element={restaurantPermissionPage('tables', <EmployeeTable />)} />
          <Route path="menuitems" element={restaurantPermissionPage('menu_items', <MenuItemsTab />)} />
          <Route path="menuitems/create" element={restaurantPermissionPage('menu_items', <CreateMenuItem />)} />
          <Route path="recipe" element={restaurantPermissionPage('menu_items', <RecipeManagementTab />)} />
          <Route path="inventory" element={restaurantPermissionPage('inventory', <InventoryManagementTab />)} />
          <Route path="promotions" element={restaurantPermissionPage('promotions', <Promotions />)} />
          <Route path="loyalty" element={restaurantPermissionPage('loyalty', <LoyaltyPrograms />)} />
          <Route path="profile" element={restaurantPermissionPage('settings', <MyProfile />)} />
          <Route path="my-devices" element={restaurantPermissionPage('settings', <MyDevices />)} />
          <Route path="language" element={restaurantPermissionPage('settings', <Language />)} />
          <Route path="access-denied" element={<RestaurantPanelAccessDenied />} />
        </Route>

        {/* Support Routes */}
        <Route path="/support" element={<ProtectedRoute allowedRoles={['Restaurant', 'Admin']}><AdminLayout /></ProtectedRoute>}>
          <Route index element={<ContactSupport />} />
          <Route path="create-ticket" element={<CreateSupportTicket />} />
          <Route path="tickets" element={<SupportTickets />} />
          <Route path="tickets/:id" element={<SupportTicketDetail />} />
        </Route>

        {/* Notifications Route */}
        <Route path="/notifications" element={<ProtectedRoute allowedRoles={['Restaurant', 'Admin']}><AdminLayout /></ProtectedRoute>}>
          <Route index element={<NotificationList />} />
        </Route>

        {/* My Devices Route */}
        <Route path="/my-devices" element={<ProtectedRoute allowedRoles={['Restaurant', 'Admin']}><AdminLayout /></ProtectedRoute>}>
          <Route index element={<MyDevices />} />
        </Route>

        {/* Profile Route */}
        <Route path="/profile" element={<ProtectedRoute allowedRoles={['Restaurant', 'Admin']}><AdminLayout /></ProtectedRoute>}>
          <Route index element={<MyProfile />} />
        </Route>

        {/* Language Route */}
        <Route path="/language" element={<ProtectedRoute allowedRoles={['Restaurant', 'Admin']}><AdminLayout /></ProtectedRoute>}>
          <Route index element={<Language />} />
        </Route>

        {/* Menu Routes */}
        <Route path="/menu" element={<ProtectedRoute allowedRoles={['Restaurant', 'Admin']}><AdminLayout /></ProtectedRoute>}>
          <Route path="create" element={<Navigate to="/dashboard/menuitems/create" replace />} />
        </Route>

        {/* Employee Dashboard Routes */}
        <Route path="/employee" element={<ProtectedRoute allowedRoles={['Employee']} requiredPanel="employee"><EmployeeLayout /></ProtectedRoute>}>
          <Route index element={<EmployeeHomeRedirect />} />
          <Route path="no-access" element={<EmployeeNoAccess />} />
          <Route path="quick-order" element={<EmployeePermissionGuard permission="quick_orders"><EmployeeQuickOrder /></EmployeePermissionGuard>} />
          <Route path="kitchen" element={<EmployeePermissionGuard permission="kitchen"><Kitchen /></EmployeePermissionGuard>} />
          <Route path="table" element={<EmployeePermissionGuard permission="tables"><EmployeeTable /></EmployeePermissionGuard>} />
          <Route path="order-history" element={<EmployeePermissionGuard permission="order_history"><EmployeeOrderHistory /></EmployeePermissionGuard>} />
          <Route path="reservations" element={<EmployeePermissionGuard permission="reservations"><EmployeeReservations /></EmployeePermissionGuard>} />
          <Route path="team-chats" element={<EmployeePermissionGuard permission="team_chats"><EmployeeTeamChats /></EmployeePermissionGuard>} />
          <Route path="attendance" element={<EmployeePermissionGuard permission="attendance"><EmployeeAttendance /></EmployeePermissionGuard>} />
          <Route path="sales-performance" element={<EmployeePermissionGuard permission="sales_performance"><EmployeeSalesPerformance /></EmployeePermissionGuard>} />
          <Route path="work-shifts" element={<EmployeePermissionGuard permission="work_shifts"><EmployeeWorkShifts /></EmployeePermissionGuard>} />
          <Route path="settings" element={<EmployeePermissionGuard permission="settings"><EmployeeSettings /></EmployeePermissionGuard>} />
          {/* Add more employee routes here as they are built */}
        </Route>

        {/* Shortcut redirects */}
        <Route path="/promotions" element={<Navigate to="/dashboard/promotions" replace />} />
        <Route path="/loyalty" element={<Navigate to="/dashboard/loyalty" replace />} />
      </Routes>
    </>
  )
}

export default App