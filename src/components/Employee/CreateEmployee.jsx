import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import {
    ArrowLeft,
    Check,
    ChefHat,
    ClipboardList,
    Clock3,
    Eye,
    EyeOff,
    Mail,
    MessageCircle,
    Monitor,
    Settings2,
    Smartphone,
    Utensils,
    Users,
    CalendarDays
} from 'lucide-react';
import {
    useCreateEmployee,
    useEmployeeCategories,
    useJobRoles,
    useResendEmployeeInvitation
} from '../../hooks/queries/useEmployee';
import useAuthStore from '../../store/authStore';
import EmployeeCategoryManager from './EmployeeCategoryManager';
import {
    EMPLOYEE_PERMISSION_OPTIONS,
    hasEmployeePermission,
    normalizeEmployeePermissions
} from '../../utils/employeePermissions';

const MANAGER_DEFAULT_PERMISSIONS = EMPLOYEE_PERMISSION_OPTIONS
    .map(({ value }) => value)
    .filter((permission) => permission !== 'payment_collection');

const ROLE_DEFAULTS = {
    cashier: ['quick_orders', 'tables', 'order_history', 'payment_collection', 'attendance', 'work_shifts', 'settings'],
    waiter: ['quick_orders', 'tables', 'order_history', 'reservations', 'team_chats', 'attendance', 'work_shifts', 'training', 'settings'],
    waitress: ['quick_orders', 'tables', 'order_history', 'reservations', 'team_chats', 'attendance', 'work_shifts', 'training', 'settings'],
    chef: ['kitchen', 'attendance', 'work_shifts', 'settings'],
    'head chef': ['kitchen', 'attendance', 'work_shifts', 'settings'],
    'sous chef': ['kitchen', 'attendance', 'work_shifts', 'settings'],
    'kitchen staff': ['kitchen', 'attendance', 'work_shifts', 'settings']
};
const RESTAURANT_PERMISSION_ORDER = [
    'dashboard', 'pos', 'orders', 'kitchen', 'floor_plan', 'reservations',
    'customers', 'invoices', 'reports', 'employee_management', 'menu_items',
    'inventory', 'settings'
];
const EMPLOYEE_PERMISSION_ORDER = [
    'quick_orders', 'kitchen', 'tables', 'order_history', 'reservations', 'training',
    'team_chats', 'attendance', 'sales_performance', 'work_shifts',
    'settings', 'payment_collection'
];
const PHONE_COUNTRY_CODES = [
    { code: '+1', flag: '🇺🇸' },
    { code: '+225', flag: '🇨🇮' },
    { code: '+33', flag: '🇫🇷' },
    { code: '+44', flag: '🇬🇧' },
    { code: '+91', flag: '🇮🇳' },
    { code: '+61', flag: '🇦🇺' },
    { code: '+81', flag: '🇯🇵' }
];

const getRoleName = (role) => {
    if (typeof role === 'string') return role.trim();
    return [role?.role, role?.role_name, role?.name, role?.value]
        .find((value) => typeof value === 'string' && value.trim())
        ?.trim() || '';
};

const getRoleDefaults = (role) => {
    const name = role.trim().toLowerCase();
    if (name === 'manager') return MANAGER_DEFAULT_PERMISSIONS;
    if (ROLE_DEFAULTS[name]) return ROLE_DEFAULTS[name];
    if (name.includes('chef')) return ROLE_DEFAULTS.chef;
    return [];
};

const SECTION_CLASSES = 'rounded-2xl border border-[#eee2f1] bg-white p-4 sm:p-5';
const INPUT_CLASSES = 'mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none transition focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/10';
const STEP_HEADER_CLASSES = 'mb-4 flex items-center gap-2 rounded-lg bg-[#f7eaf8] px-3 py-2 text-base font-bold text-gray-900';
const STEP_BADGE_CLASSES = 'flex h-6 w-6 items-center justify-center rounded-full bg-brand-accent text-sm text-white';

const CreateEmployee = () => {
    const { t } = useTranslation('employee');
    const navigate = useNavigate();
    const user = useAuthStore((state) => state.user);
    const userRole = useAuthStore((state) => state.userRole);
    const [isCategoryManagerOpen, setIsCategoryManagerOpen] = useState(false);
    const {
        data: categories = [],
        isLoading: isLoadingCategories,
        isError: hasCategoryError,
        error: categoryError,
        refetch: refetchCategories
    } = useEmployeeCategories(false);
    const {
        data: jobRoles = [],
        isLoading: isLoadingRoles,
        isError: hasRoleError,
        error: roleError,
        refetch: refetchRoles
    } = useJobRoles();
    const [formData, setFormData] = useState({
        first_name: '',
        last_name: '',
        email: '',
        phone: '',
        phone_country_code: '+1',
        role: '',
        panel_access: 'both',
        Status: true,
        permissions: [],
        login_method: 'password',
        password: '',
        confirm_password: ''
    });
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [invitationFailure, setInvitationFailure] = useState(null);

    const userRoles = [
        userRole,
        user?.role?.role_name,
        typeof user?.role === 'string' ? user.role : '',
        user?.Role_id?.role_name,
        user?.Role
    ].map((role) => String(role || '').trim().toLowerCase());
    const isRestaurantOwner = userRoles.includes('restaurant');
    const isManager = userRoles.includes('manager');
    const currentUserPermissions = user?.permissions
        ?? user?.Permissions
        ?? user?.employee?.permissions
        ?? user?.Employee?.permissions
        ?? user?.Role_id?.permissions
        ?? user?.role?.permissions;
    const managerPermissions = useMemo(
        () => new Set(normalizeEmployeePermissions(currentUserPermissions)),
        [currentUserPermissions]
    );
    const managerMayGrant = (permission) => managerPermissions.has('all') || managerPermissions.has(permission);
    const roles = useMemo(() => {
        const apiValues = Array.isArray(jobRoles)
            ? jobRoles
            : [jobRoles?.roles, jobRoles?.data].find(Array.isArray) || [];
        const values = [...apiValues, ...(Array.isArray(categories) ? categories : [])];
        const uniqueRoles = new Map();
        values
            .filter((role) => role?.active !== false)
            .forEach((role) => {
                const value = getRoleName(role);
                const key = value.toLowerCase();
                if (!value || (!isRestaurantOwner && key === 'manager') || uniqueRoles.has(key)) return;
                uniqueRoles.set(key, { value, label: role?.name || value });
            });
        return [...uniqueRoles.values()];
    }, [categories, isRestaurantOwner, jobRoles]);
    const availablePermissions = isManager
        ? EMPLOYEE_PERMISSION_OPTIONS.filter(({ value }) => managerMayGrant(value))
        : EMPLOYEE_PERMISSION_OPTIONS;
    const isKitchenRole = ['chef', 'head chef', 'sous chef'].includes(formData.role.trim().toLowerCase());
    const showKitchenInEmployeeApp = isKitchenRole && formData.panel_access !== 'restaurant';
    const restaurantPermissions = RESTAURANT_PERMISSION_ORDER
        .map((value) => EMPLOYEE_PERMISSION_OPTIONS.find((permission) => permission.value === value))
        .filter((permission) => permission && (permission.value !== 'kitchen' || !showKitchenInEmployeeApp));
    const employeePermissions = EMPLOYEE_PERMISSION_ORDER
        .map((value) => EMPLOYEE_PERMISSION_OPTIONS.find((permission) => permission.value === value))
        .filter((permission) => permission && (permission.value !== 'kitchen' || showKitchenInEmployeeApp));

    const createMutation = useCreateEmployee({
        onSuccess: (response) => {
            const result = response?.data?.data ?? response?.data ?? response;
            const employee = result?.employee ?? result;
            const emailDelivery = response?.emailDelivery ?? result?.emailDelivery;
            const employeeId = employee?.employee_id ?? employee?.Employee_id ?? employee?.id;

            if (formData.login_method === 'invitation' && emailDelivery?.sent === false) {
                setInvitationFailure({ employeeId });
                toast.error(t('create.invitationFailed', 'Employee created, but the activation email could not be sent.'));
                return;
            }

            toast.success(t('create.success', 'Employee created successfully!'));
            navigate('/dashboard/employee');
        },
        onError: (error) => {
            toast.error(error.message || t('create.error', 'Failed to create employee'));
        }
    });
    const resendMutation = useResendEmployeeInvitation({
        onSuccess: () => {
            setInvitationFailure(null);
            toast.success(t('create.invitationSent', 'Activation invitation sent.'));
            navigate('/dashboard/employee');
        },
        onError: (error) => {
            toast.error(error.message || t('create.invitationFailed', 'Unable to send the activation invitation.'));
        }
    });

    const isSubmitting = createMutation.isPending || resendMutation.isPending;
    const isEmployeePanelAvailable = formData.panel_access !== 'restaurant';
    const isRestaurantPanelAvailable = formData.panel_access !== 'employee';
    const roleLoading = isLoadingRoles || isLoadingCategories;
    const roleLoadError = hasRoleError && hasCategoryError;
    const roleFetchWarning = hasRoleError || hasCategoryError;
    const rolesErrorMessage = roleError?.message || categoryError?.message
        || t('create.rolesLoadError', 'Unable to load employee roles.');

    const handleChange = (event) => {
        const { name, value } = event.target;
        if (name === 'role') {
            const rolePermissions = getRoleDefaults(value);
            setFormData((previous) => ({
                ...previous,
                role: value,
                permissions: isManager
                    ? rolePermissions.filter(managerMayGrant)
                    : [...rolePermissions]
            }));
            return;
        }
        if (name === 'panel_access') {
            const allowedPanels = value === 'both' ? ['restaurant', 'employee'] : [value];
            setFormData((previous) => ({
                ...previous,
                panel_access: value,
                permissions: previous.permissions.filter((permission) => {
                    const option = EMPLOYEE_PERMISSION_OPTIONS.find(({ value: key }) => key === permission);
                    return option && (option.panel === 'both' || allowedPanels.includes(option.panel));
                })
            }));
            return;
        }
        if (name === 'account_status') {
            setFormData((previous) => ({ ...previous, Status: value === 'active' }));
            return;
        }
        setFormData((previous) => ({ ...previous, [name]: value }));
    };

    const handlePermissionChange = (permission, isChecked) => {
        setFormData((previous) => {
            const selected = new Set(previous.permissions);
            if (isChecked) selected.add(permission);
            else selected.delete(permission);
            return {
                ...previous,
                permissions: EMPLOYEE_PERMISSION_OPTIONS
                    .map((option) => option.value)
                    .filter((value) => selected.has(value))
            };
        });
    };

    const handleLoginMethodChange = (event) => {
        const loginMethod = event.currentTarget.value;
        setFormData((previous) => ({ ...previous, login_method: loginMethod }));
    };

    const handleGroupPermissionsChange = (permissions, isChecked) => {
        setFormData((previous) => {
            const selected = new Set(previous.permissions);
            permissions.forEach(({ value }) => {
                if (!availablePermissions.some((option) => option.value === value)) return;
                if (isChecked) selected.add(value);
                else selected.delete(value);
            });
            return {
                ...previous,
                permissions: EMPLOYEE_PERMISSION_OPTIONS
                    .map((option) => option.value)
                    .filter((value) => selected.has(value))
            };
        });
    };

    const handleSubmit = (event) => {
        event.preventDefault();

        if (!formData.first_name.trim()) {
            toast.error(t('create.validation.firstNameRequired', 'First name is required'));
            return;
        }
        if (!formData.last_name.trim()) {
            toast.error(t('create.validation.lastNameRequired', 'Last name is required'));
            return;
        }
        if (!formData.email.trim()) {
            toast.error(t('create.validation.emailRequired', 'Email is required'));
            return;
        }
        if (!formData.role) {
            toast.error(t('create.validation.roleRequired', 'Please select a role'));
            return;
        }
        if (isManager && !hasEmployeePermission(user, 'employee_management')) {
            toast.error(t('create.employeeManagementRequired', 'You do not have permission to manage employees.'));
            return;
        }
        if (formData.role.toLowerCase() === 'manager' && !isRestaurantOwner) {
            toast.error(t('create.ownerOnlyManager', 'Only the restaurant owner can create a manager.'));
            return;
        }
        if (
            isManager
            && formData.permissions.some((permission) => !managerMayGrant(permission))
        ) {
            toast.error(t('create.permissionLimit', 'You cannot grant permissions you do not have.'));
            return;
        }
        if (formData.login_method === 'password') {
            if (!formData.password) {
                toast.error(t('create.validation.passwordRequired', 'Password is required'));
                return;
            }
            if (formData.password.length < 6) {
                toast.error(t('create.validation.passwordLength', 'Password must be at least 6 characters'));
                return;
            }
            if (formData.password !== formData.confirm_password) {
                toast.error(t('create.validation.passwordMismatch', 'Passwords do not match'));
                return;
            }
        }

        const payload = {
            first_name: formData.first_name.trim(),
            last_name: formData.last_name.trim(),
            email: formData.email.trim(),
            role: formData.role,
            panel_access: formData.panel_access,
            permissions: formData.permissions,
            Status: formData.Status
        };
        if (formData.phone.trim()) {
            const phone = formData.phone.trim();
            payload.phone = phone.startsWith('+') ? phone : `${formData.phone_country_code} ${phone}`;
        }
        if (formData.login_method === 'password') payload.password = formData.password;

        setInvitationFailure(null);
        createMutation.mutate(payload);
    };

    const handleResendInvitation = () => {
        if (!invitationFailure?.employeeId) return;
        resendMutation.mutate(invitationFailure.employeeId);
    };

    const renderPermissionGroup = (title, icon, permissions, panelAvailable) => {
        const groupPermissions = permissions.filter(({ value }) => (
            availablePermissions.some((option) => option.value === value)
        ));
        const selectedCount = groupPermissions.filter(({ value }) => formData.permissions.includes(value)).length;
        const allSelected = groupPermissions.length > 0 && selectedCount === groupPermissions.length;

        return (
            <fieldset className={`min-w-0 ${SECTION_CLASSES} ${panelAvailable ? '' : 'opacity-60'}`} key={title}>
                <legend className="sr-only">{title}</legend>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-3">
                    <h3 className="flex min-w-0 items-center gap-2 text-sm font-bold text-brand-primary">
                        {icon}
                        {title}
                    </h3>
                    <label className="flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap text-xs font-medium text-gray-600">
                        <input
                            type="checkbox"
                            aria-label={t('create.selectAllForPanel', 'Select all {{panel}} permissions', {
                                panel: title
                            })}
                            checked={allSelected}
                            disabled={!panelAvailable || groupPermissions.length === 0}
                            onChange={(event) => handleGroupPermissionsChange(permissions, event.target.checked)}
                            className="h-4 w-4 accent-brand-primary"
                        />
                        {t('create.selectAll', 'Select all')}
                    </label>
                </div>
                {!panelAvailable && (
                    <p className="mb-3 text-xs text-gray-500">
                        {t('create.panelNotIncluded', 'Not included in the selected panel access.')}
                    </p>
                )}
                <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
                    {permissions.map((permission) => {
                        const isGrantable = availablePermissions.some((option) => option.value === permission.value);
                        return (
                            <label
                                key={permission.value}
                                className={`flex min-w-0 items-start gap-2 text-sm leading-5 text-gray-700 ${isGrantable && panelAvailable ? 'cursor-pointer' : 'cursor-not-allowed text-gray-400'}`}
                            >
                                <input
                                    type="checkbox"
                                    checked={formData.permissions.includes(permission.value)}
                                    disabled={!panelAvailable || !isGrantable}
                                    onChange={(event) => handlePermissionChange(permission.value, event.target.checked)}
                                    className="mt-0.5 h-4 w-4 shrink-0 rounded accent-brand-primary"
                                />
                                <span className="min-w-0 break-words">
                                    {t(`create.permissionOptions.${permission.translationKey}`, permission.value)}
                                </span>
                            </label>
                        );
                    })}
                    {isManager && permissions.some(({ value }) => !availablePermissions.some((option) => option.value === value)) && (
                        <p className="col-span-full text-xs text-gray-500">
                            {t('create.managerPermissionHint', 'You can only grant permissions assigned to your own account.')}
                        </p>
                    )}
                </div>
                <p className="mt-3 text-xs text-gray-500" aria-live="polite">
                    {t('create.permissionsSelected', '{{count}} selected', { count: selectedCount })}
                </p>
            </fieldset>
        );
    };

    const employeePreviewPermissions = employeePermissions.filter(({ value }) => (
        formData.permissions.includes(value)
    ));
    const fullName = `${formData.first_name} ${formData.last_name}`.trim();
    const initials = `${formData.first_name.charAt(0)}${formData.last_name.charAt(0)}`.toUpperCase();
    const previewIcons = {
        quick_orders: Utensils,
        tables: Monitor,
        order_history: ClipboardList,
        reservations: CalendarDays,
        team_chats: MessageCircle,
        attendance: Check,
        work_shifts: Clock3,
        training: ChefHat
    };

    return (
        <div className="h-full min-h-0 overflow-y-auto bg-surface-pink p-4 font-[Poppins] sm:p-6 lg:p-8">
            <header className="mb-6">
                <button
                    type="button"
                    onClick={() => navigate('/dashboard/employee')}
                    className="mb-4 inline-flex items-center gap-2 rounded-xl border border-brand-primary/20 bg-white px-4 py-2.5 text-sm font-semibold text-brand-primary shadow-sm transition hover:bg-brand-primary/5 focus:outline-none focus:ring-2 focus:ring-brand-primary"
                >
                    <ArrowLeft size={17} aria-hidden="true" />
                    {t('create.back', 'Back to Employees')}
                </button>
                <h1 className="text-2xl font-bold text-gray-950 sm:text-3xl">
                    {t('create.title', 'Create Employee')}
                </h1>
                <p className="mt-1 text-sm text-gray-600">
                    {t('create.subtitle', 'Add a team member and assign access for the restaurant panel and employee app.')}
                </p>
            </header>

            <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
                <form onSubmit={handleSubmit} className="min-w-0 rounded-2xl border border-[#eee2f1] bg-white p-4 shadow-sm sm:p-6">
                    <section className="mb-5">
                        <h2 className={STEP_HEADER_CLASSES}>
                            <span className={STEP_BADGE_CLASSES}>1</span>
                            {t('create.sections.employeeInformation', 'Employee Information')}
                        </h2>
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            <label className="text-xs font-semibold text-gray-700">
                                {t('create.firstName', 'First Name')} <span className="text-brand-secondary">*</span>
                                <input
                                    name="first_name"
                                    autoComplete="given-name"
                                    required
                                    value={formData.first_name}
                                    onChange={handleChange}
                                    placeholder={t('create.placeholders.firstName', 'Enter first name')}
                                    className={INPUT_CLASSES}
                                />
                            </label>
                            <label className="text-xs font-semibold text-gray-700">
                                {t('create.lastName', 'Last Name')} <span className="text-brand-secondary">*</span>
                                <input
                                    name="last_name"
                                    autoComplete="family-name"
                                    required
                                    value={formData.last_name}
                                    onChange={handleChange}
                                    placeholder={t('create.placeholders.lastName', 'Enter last name')}
                                    className={INPUT_CLASSES}
                                />
                            </label>
                            <label className="text-xs font-semibold text-gray-700">
                                {t('create.email', 'Email')} <span className="text-brand-secondary">*</span>
                                <span className="relative block">
                                    <Mail size={16} aria-hidden="true" className="absolute left-3 top-4 text-gray-400" />
                                    <input
                                        name="email"
                                        type="email"
                                        autoComplete="email"
                                        required
                                        value={formData.email}
                                        onChange={handleChange}
                                        placeholder={t('create.placeholders.email', 'Enter email')}
                                        className={`${INPUT_CLASSES} pl-9`}
                                    />
                                </span>
                            </label>
                            <label className="text-xs font-semibold text-gray-700">
                                {t('create.phone', 'Phone Number')}
                                <span className="mt-1.5 flex overflow-hidden rounded-lg border border-gray-300 bg-white focus-within:border-brand-primary focus-within:ring-2 focus-within:ring-brand-primary/10">
                                    <select
                                        name="phone_country_code"
                                        aria-label={t('create.phoneCountryCode', 'Phone country code')}
                                        value={formData.phone_country_code}
                                        onChange={handleChange}
                                        className="max-w-[108px] border-r border-gray-200 bg-white px-2 text-sm text-gray-700 outline-none"
                                    >
                                        {PHONE_COUNTRY_CODES.map(({ code, flag }) => (
                                            <option key={code} value={code}>{flag} {code}</option>
                                        ))}
                                    </select>
                                    <input
                                        name="phone"
                                        type="tel"
                                        autoComplete="tel-national"
                                        aria-label={t('create.phone', 'Phone Number')}
                                        value={formData.phone}
                                        onChange={handleChange}
                                        placeholder={t('create.placeholders.phone', 'Enter phone number')}
                                        className="min-w-0 flex-1 px-3 py-2.5 text-sm text-gray-800 outline-none"
                                    />
                                </span>
                            </label>
                            <label className="text-xs font-semibold text-gray-700">
                                {t('create.employeeId', 'Employee ID')}
                                <input
                                    type="text"
                                    readOnly
                                    value=""
                                    placeholder={t('create.employeeIdGenerated', 'Generated after saving')}
                                    aria-describedby="employee-id-hint"
                                    className={`${INPUT_CLASSES} cursor-not-allowed bg-gray-50 text-gray-500`}
                                />
                                <span id="employee-id-hint" className="sr-only">
                                    {t('create.employeeIdHint', 'Employee ID is generated by the server after creation.')}
                                </span>
                            </label>
                            <fieldset className="text-xs font-semibold text-gray-700 sm:col-span-2 lg:col-span-1">
                                <legend>{t('create.accountStatus', 'Account Status')}</legend>
                                <div className="mt-1.5 flex min-h-[42px] rounded-lg border border-gray-300 bg-white p-1">
                                    {[
                                        ['active', t('create.activeStatus', 'Active'), true],
                                        ['inactive', t('create.inactiveStatus', 'Inactive'), false]
                                    ].map(([value, label, active]) => (
                                        <label
                                            key={value}
                                            className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-md text-xs font-semibold transition ${
                                                formData.Status === active
                                                    ? 'bg-gradient-to-r from-brand-primary to-brand-secondary text-white shadow-sm'
                                                    : 'text-gray-600 hover:bg-gray-50'
                                            }`}
                                        >
                                            <input
                                                type="radio"
                                                name="account_status"
                                                value={value}
                                                checked={formData.Status === active}
                                                onChange={handleChange}
                                                className="sr-only"
                                            />
                                            {formData.Status === active && <Check size={14} aria-hidden="true" />}
                                            {label}
                                        </label>
                                    ))}
                                </div>
                            </fieldset>
                        </div>
                    </section>

                    <section className="mb-5">
                        <h2 className={STEP_HEADER_CLASSES}>
                            <span className={STEP_BADGE_CLASSES}>2</span>
                            {t('create.sections.roleAccess', 'Role & Panel Access')}
                        </h2>
                        <div className="grid gap-4 lg:grid-cols-[minmax(180px,1fr)_minmax(0,2fr)_145px]">
                            <div>
                                <div className="mb-1.5 flex items-center justify-between gap-2">
                                    <label htmlFor="employee-role" className="text-xs font-semibold text-gray-700">
                                        {t('create.role', 'Employee Role')} <span className="text-brand-secondary">*</span>
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => setIsCategoryManagerOpen(true)}
                                        className="inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:text-brand-secondary"
                                    >
                                        <Settings2 size={14} aria-hidden="true" />
                                        {t('categories.manage', 'Manage roles')}
                                    </button>
                                </div>
                                <select
                                    id="employee-role"
                                    name="role"
                                    value={formData.role}
                                    onChange={handleChange}
                                    disabled={roleLoading || roleLoadError}
                                    required
                                    className={`${INPUT_CLASSES} mt-0 cursor-pointer disabled:cursor-not-allowed disabled:bg-gray-100`}
                                >
                                    <option value="">{t('create.placeholders.selectRole', 'Select a role')}</option>
                                    {roles.map((role) => (
                                        <option key={role.value} value={role.value}>{role.label}</option>
                                    ))}
                                </select>
                                {roleLoading && <p className="mt-1 text-xs text-gray-500">{t('categories.loading', 'Loading roles...')}</p>}
                                {roleLoadError && (
                                    <div className="mt-1 text-xs text-red-700" role="alert">
                                        <span>{rolesErrorMessage}</span>
                                        <button type="button" onClick={() => { refetchRoles(); refetchCategories(); }} className="ml-2 font-semibold underline">
                                            {t('categories.retry', 'Try again')}
                                        </button>
                                    </div>
                                )}
                                {!roleLoadError && roleFetchWarning && (
                                    <div className="mt-1 text-xs text-amber-700" role="status">
                                        <span>{t('create.rolesPartialError', 'Some employee roles could not be loaded.')}</span>
                                        <button type="button" onClick={() => { refetchRoles(); refetchCategories(); }} className="ml-2 font-semibold underline">
                                            {t('categories.retry', 'Try again')}
                                        </button>
                                    </div>
                                )}
                                {!roleLoading && !roleLoadError && roles.length === 0 && (
                                    <p className="mt-1 text-xs text-gray-500">
                                        {t('create.noRolesFromApi', 'No roles are available from the employee roles API.')}
                                    </p>
                                )}
                            </div>
                            <fieldset>
                                <legend className="mb-2 text-xs font-semibold text-gray-700">
                                    {t('create.panelAccess', 'Panel Access')} <span className="text-brand-secondary">*</span>
                                </legend>
                                <div className="grid gap-2 sm:grid-cols-3">
                                    {[
                                        ['restaurant', 'create.panelOptions.restaurant', 'Restaurant panel only'],
                                        ['employee', 'create.panelOptions.employee', 'Employee app only'],
                                        ['both', 'create.panelOptions.both', 'Both panels']
                                    ].map(([value, key, fallback]) => (
                                        <label
                                            key={value}
                                            className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition ${
                                                formData.panel_access === value
                                                    ? 'border-brand-primary/30 bg-brand-primary/10 text-brand-primary'
                                                    : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                                            }`}
                                        >
                                            <input
                                                type="radio"
                                                name="panel_access"
                                                value={value}
                                                checked={formData.panel_access === value}
                                                onChange={handleChange}
                                                className="h-4 w-4 accent-brand-primary"
                                            />
                                            {t(key, fallback)}
                                        </label>
                                    ))}
                                </div>
                            </fieldset>
                            <label className="text-xs font-semibold text-gray-700">
                                {t('create.branch', 'Branch')} <span className="font-normal text-gray-400">({t('create.optional', 'Optional')})</span>
                                <select
                                    disabled
                                    aria-label={t('create.branchUnavailable', 'Branch assignment is not available in this flow')}
                                    className={`${INPUT_CLASSES} cursor-not-allowed bg-gray-100 text-gray-500`}
                                >
                                    <option>{t('create.branchNotConfigured', 'Not configured')}</option>
                                </select>
                            </label>
                        </div>
                    </section>

                    <section className="mb-5">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#f7eaf8] px-3 py-2">
                            <h2 className="flex items-center gap-2 text-base font-bold text-gray-900">
                                <span className={STEP_BADGE_CLASSES}>3</span>
                                {t('create.sections.permissions', 'Assign Permissions')}
                            </h2>
                            <p className="text-xs text-gray-600">
                                {t('create.permissionDefaultsHint', 'Default permissions are selected based on the role. Customize access as needed.')}
                            </p>
                        </div>
                        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
                            {renderPermissionGroup(
                                t('create.restaurantPermissions', 'Restaurant Panel Permissions'),
                                <Monitor size={16} aria-hidden="true" />,
                                restaurantPermissions,
                                isRestaurantPanelAvailable
                            )}
                            {renderPermissionGroup(
                                t('create.employeePermissions', 'Employee App Permissions'),
                                <Smartphone size={16} aria-hidden="true" />,
                                employeePermissions,
                                isEmployeePanelAvailable
                            )}
                        </div>
                    </section>

                    <section className="mb-5">
                        <h2 className={STEP_HEADER_CLASSES}>
                            <span className={STEP_BADGE_CLASSES}>4</span>
                            {t('create.sections.loginCredentials', 'Login Credentials')}
                        </h2>
                        <div className="grid gap-4 md:grid-cols-2">
                            <label className={`flex min-w-0 cursor-pointer items-start gap-2 rounded-xl border p-4 text-sm ${formData.login_method === 'invitation' ? 'border-brand-primary/30 bg-brand-primary/10' : 'border-gray-200'}`}>
                                <input
                                    type="radio"
                                    name="login_method"
                                    value="invitation"
                                    checked={formData.login_method === 'invitation'}
                                    onChange={handleLoginMethodChange}
                                    className="mt-0.5 h-4 w-4 accent-brand-primary"
                                />
                                <span>
                                    <span className="block font-semibold text-gray-900">
                                        {t('create.sendActivationEmail', 'Send account activation email')}
                                    </span>
                                    <span className="mt-1 block text-xs text-gray-600">
                                        {t('create.activationHelp', "We'll send a secure link to set up the password.")}
                                    </span>
                                </span>
                            </label>
                            <label className={`flex min-w-0 cursor-pointer items-start gap-2 rounded-xl border p-4 text-sm ${formData.login_method === 'password' ? 'border-brand-primary/30 bg-brand-primary/10' : 'border-gray-200'}`}>
                                <input
                                    type="radio"
                                    name="login_method"
                                    value="password"
                                    checked={formData.login_method === 'password'}
                                    onChange={handleLoginMethodChange}
                                    className="mt-0.5 h-4 w-4 accent-brand-primary"
                                />
                                <span>
                                    <span className="block font-semibold text-gray-900">
                                        {t('create.temporaryPassword', 'Create temporary password')}
                                    </span>
                                    <span className="mt-1 block text-xs text-gray-600">
                                        {t('create.temporaryPasswordHelp', 'The employee can use it to sign in immediately.')}
                                    </span>
                                </span>
                            </label>
                            {formData.login_method === 'password' && (
                                <div className="col-span-full grid min-w-0 gap-4 border-t border-gray-100 pt-4 sm:grid-cols-2">
                                    <label className="block min-w-0 text-xs font-semibold leading-5 text-gray-700">
                                        {t('create.createPassword', 'Temporary Password')} <span className="text-brand-secondary">*</span>
                                        <span className="relative mt-1.5 block">
                                            <input
                                                type={showPassword ? 'text' : 'password'}
                                                name="password"
                                                autoComplete="new-password"
                                                value={formData.password}
                                                onChange={handleChange}
                                                required
                                                className={`${INPUT_CLASSES} mt-0 pr-11`}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowPassword((visible) => !visible)}
                                                aria-label={t(showPassword ? 'create.hidePassword' : 'create.showPassword')}
                                                aria-pressed={showPassword}
                                                className="absolute inset-y-0 right-0 flex items-center rounded-r-lg px-3 text-gray-500 transition-colors hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                                            >
                                                {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                                            </button>
                                        </span>
                                    </label>
                                    <label className="block min-w-0 text-xs font-semibold leading-5 text-gray-700">
                                        {t('create.confirmPassword', 'Confirm Password')} <span className="text-brand-secondary">*</span>
                                        <span className="relative mt-1.5 block">
                                            <input
                                                type={showConfirmPassword ? 'text' : 'password'}
                                                name="confirm_password"
                                                autoComplete="new-password"
                                                value={formData.confirm_password}
                                                onChange={handleChange}
                                                required
                                                className={`${INPUT_CLASSES} mt-0 pr-11`}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowConfirmPassword((visible) => !visible)}
                                                aria-label={t(showConfirmPassword ? 'create.hidePassword' : 'create.showPassword')}
                                                aria-pressed={showConfirmPassword}
                                                className="absolute inset-y-0 right-0 flex items-center rounded-r-lg px-3 text-gray-500 transition-colors hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                                            >
                                                {showConfirmPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                                            </button>
                                        </span>
                                    </label>
                                </div>
                            )}
                        </div>
                    </section>

                    {invitationFailure && (
                        <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                            <span>{t('create.invitationRetryHint', 'The employee was created but the activation email was not delivered.')}</span>
                            {invitationFailure.employeeId && (
                                <button
                                    type="button"
                                    onClick={handleResendInvitation}
                                    disabled={resendMutation.isPending}
                                    className="rounded-lg border border-amber-400 px-3 py-2 font-semibold hover:bg-amber-100 disabled:opacity-50"
                                >
                                    {resendMutation.isPending
                                        ? t('create.resendingInvitation', 'Resending...')
                                        : t('create.resendInvitation', 'Resend invitation')}
                                </button>
                            )}
                        </div>
                    )}

                    <footer className="flex flex-col-reverse justify-between gap-3 border-t border-gray-100 pt-4 sm:flex-row">
                        <button
                            type="button"
                            onClick={() => navigate('/dashboard/employee')}
                            className="rounded-xl border border-brand-primary/40 px-6 py-2.5 text-sm font-semibold text-brand-primary transition hover:bg-brand-primary/5"
                        >
                            {t('create.cancel', 'Cancel')}
                        </button>
                        <button
                            type="submit"
                            disabled={
                                isSubmitting
                                || Boolean(invitationFailure)
                                || (isManager && !hasEmployeePermission(user, 'employee_management'))
                            }
                            className="rounded-xl bg-gradient-to-r from-brand-primary to-brand-secondary px-8 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {isSubmitting
                                ? t('create.creating', 'Saving...')
                                : t('create.save', 'Save Employee')}
                        </button>
                    </footer>
                </form>

                <aside className="rounded-2xl border border-[#eee2f1] bg-white p-4 shadow-sm sm:p-5 xl:sticky xl:top-5">
                    <h2 className="flex items-center gap-2 text-lg font-bold text-gray-900">
                        <Smartphone size={20} aria-hidden="true" className="text-brand-primary" />
                        {t('create.preview.title', 'Employee App Preview')}
                    </h2>
                    <p className="mt-1 text-sm text-gray-600">
                        {t('create.preview.subtitle', 'Preview the app menu for the selected role and permissions.')}
                    </p>
                    <div className="mt-4 rounded-2xl border border-brand-primary/10 bg-gradient-to-b from-[#fff8ff] to-white p-3">
                        <div className="mb-3 flex items-center gap-3 rounded-xl bg-[#f8e9f8] p-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-accent text-sm font-bold text-white">
                                {initials || <Users size={18} aria-hidden="true" />}
                            </div>
                            <div className="min-w-0">
                                <p className="truncate text-sm font-bold text-gray-900">
                                    {fullName || t('create.preview.employeeName', 'Employee name')}
                                </p>
                                <p className="truncate text-xs text-gray-600">
                                    {formData.role || t('create.preview.role', 'Selected role')}
                                </p>
                            </div>
                        </div>
                        {!isEmployeePanelAvailable && (
                            <p className="rounded-lg bg-gray-50 p-3 text-center text-xs text-gray-500">
                                {t('create.preview.panelUnavailable', 'Employee app access is not included.')}
                            </p>
                        )}
                        {isEmployeePanelAvailable && employeePreviewPermissions.length === 0 && (
                            <p className="rounded-lg bg-gray-50 p-3 text-center text-xs text-gray-500">
                                {t('create.preview.noPermissions', 'No employee app permissions selected.')}
                            </p>
                        )}
                        {isEmployeePanelAvailable && employeePreviewPermissions.map(({ value, translationKey }, index) => {
                            const Icon = previewIcons[value] || Users;
                            return (
                                <div
                                    key={value}
                                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${
                                        index === 0
                                            ? 'bg-gradient-to-r from-brand-primary to-brand-secondary font-semibold text-white'
                                            : 'text-gray-800'
                                    }`}
                                >
                                    <Icon size={17} aria-hidden="true" className={index === 0 ? 'text-white' : 'text-brand-primary'} />
                                    <span>{t(`create.permissionOptions.${translationKey}`, value)}</span>
                                </div>
                            );
                        })}
                        {formData.panel_access !== 'employee' && (
                            <div className="mt-3 border-t border-gray-100 pt-3">
                                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                                    {t('create.preview.restaurantPanel', 'Restaurant panel')}
                                </p>
                                <p className="mt-1 text-xs text-gray-600">
                                    {t('create.preview.restaurantPermissionCount', '{{count}} permissions assigned', {
                                        count: restaurantPermissions.filter(({ value }) => formData.permissions.includes(value)).length
                                    })}
                                </p>
                            </div>
                        )}
                    </div>
                </aside>
            </div>
            {isCategoryManagerOpen && <EmployeeCategoryManager onClose={() => setIsCategoryManagerOpen(false)} />}
        </div>
    );
};

export default CreateEmployee;
