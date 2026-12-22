import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { ArrowLeft, Eye, EyeOff, Settings2 } from 'lucide-react';
import { useCreateEmployee, useEmployeeCategories } from '../../hooks/queries/useEmployee';
import EmployeeCategoryManager from './EmployeeCategoryManager';
import { EMPLOYEE_PERMISSION_OPTIONS } from '../../utils/employeePermissions';

const CreateEmployee = () => {
    const { t } = useTranslation('employee');
    const navigate = useNavigate();
    const [isCategoryManagerOpen, setIsCategoryManagerOpen] = useState(false);
    const {
        data: categories = [],
        isLoading: isLoadingCategories,
        isError: hasCategoryError,
        error: categoryError,
        refetch: refetchCategories
    } = useEmployeeCategories(false);

    const [formData, setFormData] = useState({
        first_name: '',
        last_name: '',
        role: '',
        permissions: [],
        email: '',
        password: '',
        confirm_password: ''
    });
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handlePermissionChange = (permission, isChecked) => {
        setFormData((prev) => {
            const selected = new Set(prev.permissions);
            if (isChecked) selected.add(permission);
            else selected.delete(permission);
            return {
                ...prev,
                permissions: EMPLOYEE_PERMISSION_OPTIONS
                    .map((option) => option.value)
                    .filter((value) => selected.has(value))
            };
        });
    };

    const handleAllPermissionsChange = (isChecked) => {
        setFormData((prev) => ({
            ...prev,
            permissions: isChecked
                ? EMPLOYEE_PERMISSION_OPTIONS.map((option) => option.value)
                : []
        }));
    };

    const createMutation = useCreateEmployee({
        onSuccess: (response) => {
            if (response.success || response.status === 200 || response.data) {
                toast.success(t('create.success', 'Employee created successfully!'));
                navigate('/dashboard/employee');
            } else {
                toast.error(response.message || t('create.error', 'Failed to create employee'));
            }
        },
        onError: (error) => {
            toast.error(error.message || t('create.error', 'An error occurred during creation.'));
        }
    });

    const isSubmitting = createMutation.isPending;

    const handleSubmit = (e) => {
        e.preventDefault();

        // Basic validation
        if (!formData.first_name?.trim()) {
            toast.error(t('create.validation.firstNameRequired', 'First name is required'));
            return;
        }
        if (!formData.last_name?.trim()) {
            toast.error(t('create.validation.lastNameRequired', 'Last name is required'));
            return;
        }
        if (!formData.role) {
            toast.error(t('create.validation.roleRequired', 'Please select a role'));
            return;
        }
        if (!formData.email?.trim()) {
            toast.error(t('create.validation.emailRequired', 'Email is required'));
            return;
        }
        if (!formData.password) {
            toast.error(t('create.validation.passwordRequired', 'Password is required'));
            return;
        }
        if (formData.password !== formData.confirm_password) {
            toast.error(t('create.validation.passwordMismatch', 'Passwords do not match'));
            return;
        }

        const payload = {
            first_name: formData.first_name.trim(),
            last_name: formData.last_name.trim(),
            email: formData.email.trim(),
            phone: '+1 555-0199',
            role: formData.role,
            permissions: [...formData.permissions],
            responsibility: formData.role === 'Cashier' 
                ? 'Billing & Cashiering' 
                : formData.role === 'Chef' 
                    ? 'Kitchen Coordination' 
                    : formData.role === 'Waiter'
                        ? 'Table Service'
                        : 'General Operations',
            onboarding_date: new Date().toISOString().split('T')[0],
            experience_years: 1,
            shift_timings: '9:00 - 20:00',
            total_leave_days: 12,
            leave_left_days: 12,
            profile_image: '',
            password: formData.password,
            status: true
        };

        createMutation.mutate(payload);
    };

    return (
        <div className="p-4 sm:p-6 lg:p-8 font-[Poppins]">
            {/* Header */}
            <div className="mb-8 flex flex-wrap items-center gap-4">
                <button
                    type="button"
                    onClick={() => navigate('/dashboard/employee')}
                    className="inline-flex items-center gap-2 rounded-xl border border-purple-200 bg-white px-4 py-2.5 text-sm font-semibold text-purple-800 shadow-sm transition hover:bg-purple-50 focus:outline-none focus:ring-2 focus:ring-purple-400"
                >
                    <ArrowLeft size={17} aria-hidden="true" />
                    {t('create.back', 'Back to Employees')}
                </button>
                <h1 className="text-2xl sm:text-[32px] font-bold text-black">
                    {t('create.title', 'Create Employee')}
                </h1>
            </div>

            {/* Form Container */}
            <div className="bg-[#FAF5F8] p-6 sm:p-10 lg:p-12 rounded-[24px] w-full max-w-5xl border border-[#F2E7EE] shadow-xs">
                <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-6">
                    
                    {/* First Name */}
                    <div>
                        <label className="block text-sm font-medium text-gray-800 mb-1.5">
                            {t('create.firstName', 'First Name')}
                        </label>
                        <input
                            type="text"
                            name="first_name"
                            value={formData.first_name}
                            onChange={handleChange}
                            placeholder={t('create.placeholders.firstName', 'Type Business name')}
                            className="w-full border border-gray-300 rounded-[8px] px-4 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-purple-400 bg-white"
                        />
                    </div>

                    {/* Last Name */}
                    <div>
                        <label className="block text-sm font-medium text-gray-800 mb-1.5">
                            {t('create.lastName', 'Last Name')}
                        </label>
                        <input
                            type="text"
                            name="last_name"
                            value={formData.last_name}
                            onChange={handleChange}
                            placeholder={t('create.placeholders.lastName', 'Type Business name')}
                            className="w-full border border-gray-300 rounded-[8px] px-4 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-purple-400 bg-white"
                        />
                    </div>

                    {/* Role */}
                    <div>
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                            <label htmlFor="employee-role" className="block text-sm font-medium text-gray-800">
                                {t('create.role', 'Role')}
                            </label>
                            <button
                                type="button"
                                onClick={() => setIsCategoryManagerOpen(true)}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-purple-700 hover:text-purple-900"
                            >
                                <Settings2 size={14} aria-hidden="true" />
                                {t('categories.manage', 'Manage categories')}
                            </button>
                        </div>
                        <select
                            id="employee-role"
                            name="role"
                            value={formData.role}
                            onChange={handleChange}
                            disabled={isLoadingCategories || hasCategoryError}
                            className="w-full border border-gray-300 rounded-[8px] px-4 py-2.5 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-purple-400 bg-white cursor-pointer disabled:cursor-not-allowed disabled:bg-gray-100"
                        >
                            <option value="">{t('create.placeholders.selectRole', 'Enter Role')}</option>
                            {categories.filter((category) => category.active !== false).map((category) => (
                                <option key={category._id || category.role} value={category.role || category.name}>
                                    {category.name || category.role}
                                </option>
                            ))}
                        </select>
                        {isLoadingCategories && (
                            <p className="mt-1 text-xs text-gray-500">{t('categories.loading', 'Loading categories...')}</p>
                        )}
                        {hasCategoryError && (
                            <div className="mt-1 text-xs text-red-700" role="alert">
                                <span>{categoryError?.message || t('categories.loadError', 'Unable to load categories.')}</span>
                                <button type="button" onClick={() => refetchCategories()} className="ml-2 font-semibold underline">
                                    {t('categories.retry', 'Try again')}
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Permissions */}
                    <fieldset className="rounded-lg border border-gray-300 bg-white p-4">
                        <legend className="px-1 text-sm font-medium text-gray-800">
                            {t('create.permissions', 'Permissions')}
                        </legend>
                        <label className="mb-3 flex cursor-pointer items-center gap-2 border-b border-gray-100 pb-3 text-sm font-semibold text-purple-800">
                            <input
                                type="checkbox"
                                checked={formData.permissions.length === EMPLOYEE_PERMISSION_OPTIONS.length}
                                onChange={(event) => handleAllPermissionsChange(event.target.checked)}
                                className="h-4 w-4 rounded border-gray-300 accent-purple-700"
                            />
                            {t('create.allPermissions', 'Select all permissions')}
                        </label>
                        <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                            {EMPLOYEE_PERMISSION_OPTIONS.map((permission) => (
                                <label key={permission.value} className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
                                    <input
                                        type="checkbox"
                                        name="permissions"
                                        value={permission.value}
                                        checked={formData.permissions.includes(permission.value)}
                                        onChange={(event) => handlePermissionChange(permission.value, event.target.checked)}
                                        className="h-4 w-4 rounded border-gray-300 accent-purple-700"
                                    />
                                    {t(`create.permissionOptions.${permission.translationKey}`, permission.value)}
                                </label>
                            ))}
                        </div>
                        <p className="mt-3 text-xs text-gray-500" aria-live="polite">
                            {t('create.permissionsSelected', '{{count}} selected', { count: formData.permissions.length })}
                        </p>
                    </fieldset>

                    {/* Email */}
                    <div>
                        <label className="block text-sm font-medium text-gray-800 mb-1.5">
                            {t('create.email', 'Email')}
                        </label>
                        <input
                            type="email"
                            name="email"
                            value={formData.email}
                            onChange={handleChange}
                            placeholder={t('create.placeholders.email', 'Enter Email')}
                            className="w-full border border-gray-300 rounded-[8px] px-4 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-purple-400 bg-white"
                        />
                    </div>

                    {/* Blank second column on desktop to match exact Figma layout */}
                    <div className="hidden md:block" />

                    {/* Create Password */}
                    <div>
                        <label className="block text-sm font-medium text-gray-800 mb-1.5">
                            {t('create.createPassword', 'Create Password')}
                        </label>
                        <div className="relative">
                            <input
                                type={showPassword ? 'text' : 'password'}
                                name="password"
                                autoComplete="new-password"
                                value={formData.password}
                                onChange={handleChange}
                                placeholder={t('create.placeholders.password', 'Create Password')}
                                className="w-full border border-gray-300 rounded-[8px] px-4 py-2.5 pr-12 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-purple-400 bg-white"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((visible) => !visible)}
                                aria-label={t(showPassword ? 'create.hidePassword' : 'create.showPassword')}
                                aria-pressed={showPassword}
                                className="absolute inset-y-0 right-0 flex items-center px-4 text-gray-500 hover:text-gray-800 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-purple-400 rounded-r-[8px]"
                            >
                                {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                            </button>
                        </div>
                    </div>

                    {/* Confirm Password */}
                    <div>
                        <label className="block text-sm font-medium text-gray-800 mb-1.5">
                            {t('create.confirmPassword', 'Confirm Password')}
                        </label>
                        <div className="relative">
                            <input
                                type={showConfirmPassword ? 'text' : 'password'}
                                name="confirm_password"
                                autoComplete="new-password"
                                value={formData.confirm_password}
                                onChange={handleChange}
                                placeholder={t('create.placeholders.confirmPassword', 'Confirm Password')}
                                className="w-full border border-gray-300 rounded-[8px] px-4 py-2.5 pr-12 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-purple-400 bg-white"
                            />
                            <button
                                type="button"
                                onClick={() => setShowConfirmPassword((visible) => !visible)}
                                aria-label={t(showConfirmPassword ? 'create.hidePassword' : 'create.showPassword')}
                                aria-pressed={showConfirmPassword}
                                className="absolute inset-y-0 right-0 flex items-center px-4 text-gray-500 hover:text-gray-800 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-purple-400 rounded-r-[8px]"
                            >
                                {showConfirmPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                            </button>
                        </div>
                    </div>

                    {/* Submit Button */}
                    <div className="md:col-span-2 flex justify-center mt-6">
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="w-full max-w-[440px] py-3.5 rounded-xl font-semibold text-[16px] text-white hover:opacity-95 transition-opacity disabled:opacity-50 shadow cursor-pointer"
                            style={{ background: 'linear-gradient(90deg, #6A1B9A 0%, #D32F2F 100%)' }}
                        >
                            {isSubmitting ? t('create.creating', 'Saving...') : t('create.save', 'Save')}
                        </button>
                    </div>
                </form>
            </div>
            {isCategoryManagerOpen && <EmployeeCategoryManager onClose={() => setIsCategoryManagerOpen(false)} />}
        </div>
    );
};

export default CreateEmployee;