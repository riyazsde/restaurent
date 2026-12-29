import { useState } from 'react'
import { useNavigate, Link, useLocation, useParams } from 'react-router-dom'
import { Layers, Monitor, Smartphone, Trash2 } from 'lucide-react';
import { FiEdit, FiChevronRight } from 'react-icons/fi';
import profile from '../assets/profile.png'
import pic from '../assets/pic.png'
import save from '../assets/save.svg'
import group from '../assets/group.svg'
import { FaStar } from "react-icons/fa";
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import {
    useEmployeeDetails,
    useEmployeePerformance,
    useDeleteEmployee,
    useUpdateEmployee,
} from '../../hooks/queries/useEmployee';
import { useRestaurant } from '../../hooks/queries/usePos';
import { resolveCurrencySymbol } from '../../utils/currencyUtils';
import { EMPLOYEE_PERMISSION_OPTIONS, normalizeEmployeePermissions } from '../../utils/employeePermissions';

const PERMISSION_GROUPS = [
    {
        panel: 'restaurant',
        titleKey: 'performance.permissionGroups.restaurant',
        title: 'Restaurant panel',
        Icon: Monitor,
        headingClass: 'text-violet-800',
        borderClass: 'border-violet-200 bg-violet-50/60',
        selectedClass: 'border-violet-200 bg-white',
        pillClass: 'border-violet-200 bg-violet-50 text-violet-900'
    },
    {
        panel: 'employee',
        titleKey: 'performance.permissionGroups.employee',
        title: 'Employee app',
        Icon: Smartphone,
        headingClass: 'text-sky-800',
        borderClass: 'border-sky-200 bg-sky-50/60',
        selectedClass: 'border-sky-200 bg-white',
        pillClass: 'border-sky-200 bg-sky-50 text-sky-900'
    },
    {
        panel: 'both',
        titleKey: 'performance.permissionGroups.shared',
        title: 'Shared access',
        Icon: Layers,
        headingClass: 'text-emerald-800',
        borderClass: 'border-emerald-200 bg-emerald-50/60',
        selectedClass: 'border-emerald-200 bg-white',
        pillClass: 'border-emerald-200 bg-emerald-50 text-emerald-900'
    },
    {
        panel: 'other',
        titleKey: 'performance.permissionGroups.other',
        title: 'Other permissions',
        Icon: Layers,
        headingClass: 'text-gray-700',
        borderClass: 'border-gray-200 bg-gray-50',
        pillClass: 'border-gray-200 bg-white text-gray-800'
    }
];

const Performance = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { id: employeeId } = useParams();
    const { employee } = location.state || {};
    const { t } = useTranslation('employee');

    const { data: restaurantData } = useRestaurant();
    const currency = resolveCurrencySymbol(restaurantData?.currency) || '';

    const [activeTab, setActiveTab] = useState("Details");
    const [isModalOpen, setIsModalOpen] = useState(false); // State for the delete modal
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editFormData, setEditFormData] = useState({
        first_name: '',
        last_name: '',
        email: '',
        phone: '',
        role: '',
        responsibility: '',
        permissions: []
    });
    const userId = employeeId || employee?.user_id;

    // TanStack Query for employee details
    const {
        data: employeeData = null,
        isLoading: isLoadingDetails,
        refetch: refetchEmployeeDetails
    } = useEmployeeDetails(userId);
    const updateEmployeeMutation = useUpdateEmployee();

    // TanStack Query for employee performance
    const { data: performanceData = null, isLoading: isLoadingPerformance } = useEmployeePerformance(userId, {
        enabled: Boolean(userId && activeTab === "Performance")
    });

    // Delete employee mutation
    const { mutate: deleteEmployee, isPending: isDeleting } = useDeleteEmployee({
        onSuccess: () => {
            toast.success(t('performance.deleteSuccess', 'Employee deleted successfully'));
            setIsModalOpen(false);
            navigate('/dashboard/employee');
        },
        onError: (err) => {
            toast.error(
                err?.response?.data?.message ||
                t('performance.deleteError', 'Failed to delete employee')
            );
        },
    });

    // Prefer the actual employee_id from API data, fall back to route param / state
    const deleteId =
        employeeData?.employee_id ||
        employeeData?.employee_id_code ||
        employeeId ||
        employee?.user_id;
    const updateId = employeeData?.Employee_id
        || employeeData?.employee_id
        || employee?.Employee_id
        || employee?.employee_id
        || userId;

    const employeePermissions = normalizeEmployeePermissions(
        employeeData?.permissions
        ?? employeeData?.Permissions
        ?? employeeData?.user?.permissions
        ?? employeeData?.employee?.permissions
        ?? employeeData?.role?.permissions
        ?? employeeData?.Role_id?.permissions
        ?? employee?.permissions
        ?? employee?.Permissions
        ?? employee?.user?.permissions
        ?? employee?.Role_id?.permissions
    ).map((permission) => (
        EMPLOYEE_PERMISSION_OPTIONS.find((option) => option.value.toLowerCase() === permission)?.value
        || permission
    ));

    const handleEditStart = () => {
        const fullName = employeeData?.full_name || employeeData?.name || employee?.full_name || '';
        const [firstName = '', ...lastNameParts] = fullName.split(' ');
        setEditFormData({
            first_name: employeeData?.first_name || employee?.first_name || firstName,
            last_name: employeeData?.last_name || employee?.last_name || lastNameParts.join(' '),
            email: employeeData?.email || employee?.email || '',
            phone: employeeData?.phone || employee?.phone || '',
            role: employeeData?.role?.role_name || employeeData?.role || employee?.role || '',
            responsibility: employeeData?.responsibility?.Responsibility_name
                || employeeData?.responsibility?.responsibility_name
                || employeeData?.responsibility
                || employee?.responsibility
                || '',
            permissions: employeePermissions.includes('all')
                ? EMPLOYEE_PERMISSION_OPTIONS.map((option) => option.value)
                : [...employeePermissions]
        });
        setIsEditModalOpen(true);
    };

    const handleEditPermissionChange = (permission, isChecked) => {
        setEditFormData((current) => ({
            ...current,
            permissions: isChecked
                ? [...new Set([...current.permissions, permission])]
                : current.permissions.filter((value) => value !== permission)
        }));
    };

    const handleEditSave = async (event) => {
        event.preventDefault();
        if (!updateId) {
            toast.error(t('performance.errors.updateEmployee', 'Unable to update employee details.'));
            return;
        }

        try {
            const response = await updateEmployeeMutation.mutateAsync({
                Employee_id: updateId,
                first_name: editFormData.first_name.trim(),
                last_name: editFormData.last_name.trim(),
                email: editFormData.email.trim(),
                phone: editFormData.phone.trim(),
                role: editFormData.role.trim(),
                responsibility: editFormData.responsibility.trim(),
                permissions: editFormData.permissions
            });
            if (response?.success === false) {
                throw new Error(response.message || t('performance.errors.updateEmployee', 'Unable to update employee details.'));
            }
            await refetchEmployeeDetails();
            toast.success(t('performance.updateSuccess', 'Employee details updated.'));
            setIsEditModalOpen(false);
        } catch (error) {
            toast.error(error.message || t('performance.errors.updateEmployee', 'Unable to update employee details.'));
        }
    };

    const handleDeleteConfirm = () => {
        if (!deleteId) {
            toast.error(t('performance.deleteError', 'Failed to delete employee'));
            return;
        }
        deleteEmployee(deleteId);
    };

    const InfoBox = ({ label, value }) => (
        <div>
            <p className="text-black font-semibold text-[14px] mb-2">{label}</p>
            <div style={{
                background: 'linear-gradient(180deg, rgba(106, 27, 154, 0.1) 0%, rgba(211, 47, 47, 0.1) 100%)'
            }} className="flex min-h-[48px] items-center rounded-lg px-4 py-2.5">
                <span className="min-w-0 truncate text-[14px] text-gray-800">{value}</span>
            </div>
        </div>
    );

    const GradientBox = ({ label, value }) => (
        <div style={{
            background: 'linear-gradient(180deg, #6A1B9A 0%, #D32F2F 100%)'
        }} className="text-white px-3 sm:px-4 py-2 rounded-md text-center min-w-[80px] sm:min-w-[100px]">
            <p className="font-semibold text-sm sm:text-base">{value}</p>
            <p className="text-xs">{label}</p>
        </div>
    );

    return (
        <>
            <div style={{ fontFamily: 'Poppins' }} className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 sm:p-6 pb-2">
                <div className="flex items-center gap-3 text-gray-500 text-[24px] sm:text-[32px] font-semibold">
                    <Link to="/dashboard/employee" className="hover:text-gray-700 transition-colors">
                        {t('performance.title')}
                    </Link>
                    <FiChevronRight size={32} className="text-black mt-1" />
                    <span className="text-black font-bold">{employee?.Role_id?.role_name || employee?.role || t('list.title')}</span>
                </div>
            </div>
            <div style={{ fontFamily: 'Poppins' }} className="max-w-7xl mx-auto p-4 sm:p-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4 mb-6">
                    <div className="flex gap-6 text-[16px] font-bold">
                        <button
                            onClick={() => setActiveTab("Details")}
                            className={`relative pb-3 ${activeTab === "Details"
                                ? "text-[#C21D00] after:absolute after:left-0 after:bottom-0 after:h-[3px] after:w-full after:bg-[#C21D00] after:rounded-full"
                                : "text-gray-500 hover:text-gray-700"
                                }`}
                        >
                            {t('performance.tabs.details')}
                        </button>
                        <button
                            onClick={() => setActiveTab("Performance")}
                            className={`relative pb-3 ${activeTab === "Performance"
                                ? "text-[#C21D00] after:absolute after:left-0 after:bottom-0 after:h-[3px] after:w-full after:bg-[#C21D00] after:rounded-full"
                                : "text-gray-500 hover:text-gray-700"
                                }`}
                        >
                            {t('performance.tabs.performance')}
                        </button>
                    </div>
                    <div className="flex-1 h-[1px] bg-gray-200 mb-3" />
                    <button
                        onClick={() => setIsModalOpen(true)}
                        disabled={isDeleting || !deleteId}
                        className="flex items-center gap-2 text-white bg-[#C21D00] px-4 py-2.5 rounded-md font-medium text-[14px] hover:bg-red-700 transition mb-[2px] disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                        {isDeleting
                            ? t('performance.deleting', 'Deleting...')
                            : t('performance.delete')}
                        <Trash2 size={16} />
                    </button>
                </div>

                <div className="mt-4 text-sm text-gray-700">
                    {activeTab === "Details" && (
                        isLoadingDetails ? (
                            <div className="flex items-center justify-center py-12">
                                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
                                <span className="ml-3 text-lg text-gray-600">{t('performance.loadingDetails')}</span>
                            </div>
                        ) : (
                            <div className="space-y-6 sm:space-y-8">
                                <div>
                                    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                                        <h2 className="font-semibold text-[18px] sm:text-[20px] text-gray-700">
                                            {t('performance.employeeDetails')}
                                        </h2>
                                        <button
                                            type="button"
                                            onClick={handleEditStart}
                                            disabled={!updateId || updateEmployeeMutation.isPending}
                                            className="inline-flex items-center gap-2 rounded-xl border border-purple-200 bg-white px-4 py-2.5 text-sm font-semibold text-purple-800 shadow-sm transition hover:border-purple-300 hover:bg-purple-50 hover:shadow focus:outline-none focus:ring-2 focus:ring-purple-400 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            <FiEdit size={16} aria-hidden="true" />
                                            {t('performance.editButton', 'Edit employee')}
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-6 items-start">
                                        <div className="col-span-1">
                                            <img
                                                src={employeeData?.user_image || employee?.profile_image || pic}
                                                alt="Employee"
                                                className="rounded-[20px] w-full max-w-[290px] h-[200px] object-cover"
                                                onError={(e) => { e.target.src = pic; }}
                                            />
                                        </div>
                                        <div className="col-span-1 sm:col-span-3 grid grid-cols-1 sm:grid-cols-3 gap-6">
                                            <InfoBox label={t('performance.labels.name')} value={employeeData?.full_name || `${employeeData?.first_name || ''} ${employeeData?.last_name || ''}`.trim() || employeeData?.name || employee?.first_name || 'N/A'} />
                                            <InfoBox label={t('performance.labels.email')} value={employeeData?.email || employee?.email || 'N/A'} />
                                            <InfoBox label={t('performance.labels.phone')} value={employeeData?.phone || employee?.phone || 'N/A'} />
                                            <InfoBox label={t('performance.labels.employeeId')} value={employeeData?.employee_id_code || employeeData?.employee_login_code || employeeData?.employee_id || employee?.employee_id_code || 'N/A'} />
                                            <InfoBox label={t('performance.labels.role')} value={employeeData?.role?.role_name || employeeData?.role || employee?.role || 'N/A'} />
                                            <InfoBox label={t('performance.labels.responsibility')} value={employeeData?.responsibility?.Responsibility_name || employeeData?.responsibility || employee?.responsibility || 'N/A'} />
                                        </div>
                                    </div>
                                </div>
                                <section className="rounded-2xl border border-purple-100 bg-white p-5 shadow-sm">
                                    <h2 className="mb-4 text-lg font-semibold text-gray-900">
                                        {t('performance.permissions', 'Permissions')}
                                    </h2>
                                    {employeePermissions.length > 0 ? (
                                        <div className="space-y-3">
                                            {PERMISSION_GROUPS.map((group) => {
                                                const GroupIcon = group.Icon;
                                                const groupPermissions = employeePermissions.filter((permission) => {
                                                    const permissionOption = EMPLOYEE_PERMISSION_OPTIONS.find(
                                                        (option) => option.value.toLowerCase() === permission
                                                    );
                                                    if (group.panel === 'both') {
                                                        return permission === 'all'
                                                            || (permissionOption?.panel === 'both' && !permissionOption.group);
                                                    }
                                                    if (group.panel === 'other') {
                                                        return permission !== 'all' && !permissionOption;
                                                    }
                                                    return (permissionOption?.group || permissionOption?.panel) === group.panel;
                                                });
                                                if (groupPermissions.length === 0) return null;

                                                return (
                                                    <section
                                                        key={group.panel}
                                                        aria-labelledby={`employee-permission-group-${group.panel}`}
                                                        className={`rounded-xl border p-3 sm:p-4 ${group.borderClass}`}
                                                    >
                                                        <h3
                                                            id={`employee-permission-group-${group.panel}`}
                                                            className={`mb-3 flex items-center gap-2 text-sm font-semibold ${group.headingClass}`}
                                                        >
                                                            <GroupIcon size={16} aria-hidden="true" />
                                                            {t(group.titleKey, group.title)}
                                                        </h3>
                                                        <div className="flex flex-wrap gap-2">
                                                            {groupPermissions.map((permission) => {
                                                                const permissionOption = EMPLOYEE_PERMISSION_OPTIONS.find(
                                                                    (option) => option.value.toLowerCase() === permission
                                                                );
                                                                const label = permissionOption
                                                                    ? t(`create.permissionOptions.${permissionOption.translationKey}`, permissionOption.value)
                                                                    : permission === 'all'
                                                                        ? t('create.allPermissions', 'All permissions')
                                                                        : permission;
                                                                return (
                                                                    <span
                                                                        key={permission}
                                                                        className={`rounded-full border px-3 py-1 text-sm font-medium ${group.pillClass}`}
                                                                    >
                                                                        {label}
                                                                    </span>
                                                                );
                                                            })}
                                                        </div>
                                                    </section>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <p className="text-sm text-gray-500">
                                            {t('performance.noPermissions', 'No permissions assigned.')}
                                        </p>
                                    )}
                                </section>
                                <div>
                                    <h2 className="font-semibold text-[18px] sm:text-[20px] text-gray-500 mb-6 mt-8">{t('performance.workDetails')}</h2>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 max-w-full sm:max-w-[75%]">
                                        <InfoBox label={t('performance.labels.onboardingDate')} value={employeeData?.onboarding_date ? new Date(employeeData.onboarding_date).toLocaleDateString() : (employee?.onboarding_date ? new Date(employee.onboarding_date).toLocaleDateString() : 'N/A')} />
                                        <InfoBox label={t('performance.labels.experience')} value={employeeData?.experience?.display || (employeeData?.experience_years ? `${employeeData.experience_years} Year's` : (employee?.experience_years ? `${employee.experience_years} Year's` : 'N/A'))} />
                                        <div className="hidden sm:block"></div>
                                        <InfoBox label={t('performance.labels.shiftTimings', 'Shift Timings')} value={employeeData?.shift_timings || employee?.shift_timings || 'N/A'} />
                                        <InfoBox label={t('performance.labels.totalLeave', 'Total Leave')} value={employeeData?.total_leave_days || employee?.total_leave_days ? `${employeeData?.total_leave_days || employee?.total_leave_days} Day's` : 'N/A'} />
                                        <InfoBox label={t('performance.labels.leaveLeft', 'Leave Left')} value={employeeData?.leave_left_days || employee?.leave_left_days ? `${employeeData?.leave_left_days || employee?.leave_left_days} Day's` : 'N/A'} />
                                    </div>
                                </div>
                            </div>
                        ))}
                    {activeTab === "Performance" && (
                        isLoadingPerformance ? (
                            <div className="flex items-center justify-center py-12">
                                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
                                <span className="ml-3 text-lg text-gray-600">{t('performance.loadingPerformance')}</span>
                            </div>
                        ) : performanceData ? (
                            <div className="p-3 sm:p-6 font-[Poppins] text-xs sm:text-sm">
                                {/* Employee Quick Stats */}
                                <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center gap-2 sm:gap-3 mb-6">
                                    <div style={{
                                        background: 'linear-gradient(180deg, rgba(106, 27, 154, 0.1) 0%, rgba(211, 47, 47, 0.1) 100%)'
                                    }} className="flex items-center gap-2 bg-white text-black px-3 py-3 rounded-md">
                                        <img
                                            src={performanceData.employeeDetails?.image || profile}
                                            alt="Employee"
                                            className="w-10 h-10 rounded-full object-cover"
                                            onError={(e) => { e.target.src = profile; }}
                                        />
                                        <div>
                                            <p className="font-medium leading-tight">{performanceData.employeeDetails?.Name || 'N/A'}</p>
                                            <p className="text-xs">{performanceData.employeeDetails?.role || 'N/A'}</p>
                                        </div>
                                    </div>
                                    <GradientBox label={t('performance.stats.clockIn')} value={performanceData.employeeDetails?.clockin || 'N/A'} />
                                    <GradientBox label={t('performance.stats.hrsWorked')} value={performanceData.employeeDetails?.WorkedToday || 0} />
                                    <GradientBox label={t('performance.stats.minsBreak')} value={performanceData.employeeDetails?.MinsBreak || 0} />
                                    <GradientBox label={t('performance.stats.leavesLeft')} value={performanceData.employeeDetails?.LeavesLeft || 0} />
                                </div>

                                {/* Charts Section */}
                                <div className="mt-6 sm:mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6">
                                    {/* Avg Working Hours Chart */}
                                    <div>
                                        <h2 className="text-lg sm:text-[24px] text-black font-semibold mb-2">{t('performance.charts.avgWorkingHrs')}</h2>
                                        <div className="bg-white mt-3 sm:mt-4 rounded-2xl shadow-xl p-3 sm:p-4">
                                            <div className="flex justify-end mb-2 gap-3 sm:gap-4 text-xs sm:text-sm">
                                                <div className="flex items-center gap-1">
                                                    <span className="w-2 sm:w-3 h-2 sm:h-3 rounded-full bg-blue-600"></span>
                                                    {t('performance.charts.serving')}
                                                </div>
                                                <div className="flex items-center gap-1">
                                                    <span className="w-2 sm:w-3 h-2 sm:h-3 rounded-full bg-teal-400"></span>
                                                    {t('performance.charts.helping')}
                                                </div>
                                            </div>
                                            <div className="w-full h-40 sm:h-64 flex items-center justify-center">
                                                <img src={group} alt="Bar Chart" className="w-full h-auto object-contain" />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Total Tips Earned */}
                                    <div>
                                        <h2 className="text-lg sm:text-[24px] text-black font-semibold mb-2">{t('performance.charts.totalTips')}</h2>
                                        <div className="bg-white mt-3 sm:mt-4 rounded-2xl shadow-xl p-3 sm:p-4">
                                            <div className="text-center py-6">
                                                <div className="text-5xl sm:text-6xl font-bold bg-gradient-to-b from-[#6A1B9A] to-[#D32F2F] bg-clip-text text-transparent mb-2">
                                                    {performanceData.totalTipsEarned?.totalTips || 0}
                                                </div>
                                                <p className="text-lg sm:text-xl font-semibold text-gray-700">
                                                    {performanceData.totalTipsEarned?.currency || currency}
                                                </p>
                                            </div>

                                            <div className="text-center mt-4 space-y-1">
                                                <p className="text-xs sm:text-sm text-gray-600">
                                                    {t('performance.charts.earnedTip')} {performanceData.totalTipsEarned?.period || '30 days'}
                                                </p>
                                                {performanceData.totalTipsEarned?.avgTipMin !== undefined && performanceData.totalTipsEarned?.avgTipMax !== undefined && (
                                                    <p className="text-xs text-gray-500">
                                                        Avg: {performanceData.totalTipsEarned.avgTipMin} - {performanceData.totalTipsEarned.avgTipMax} {performanceData.totalTipsEarned?.currency || currency}
                                                    </p>
                                                )}
                                                {performanceData.totalTipsEarned?.percentage !== undefined && (
                                                    <p className="text-xs text-gray-500">
                                                        {performanceData.totalTipsEarned.percentage}% {t('performance.charts.ofEarnings')}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Feedback Section */}
                                <div>
                                    <h2 style={{ fontFamily: 'Manrope' }} className="text-[20px] sm:text-[29px] font-semibold mt-6 sm:mt-8 mb-4">{t('performance.feedback.title')}</h2>
                                    <div style={{ fontFamily: 'Poppins' }} className="grid grid-cols-1 gap-4 sm:grid-cols-[250px_1fr] sm:gap-6">
                                        {/* Overall Feedback */}
                                        <div className="bg-white rounded-xl p-3 sm:p-4 shadow-xl">
                                            <div className="flex justify-between font-medium mb-2 text-xs sm:text-sm">
                                                <span>{t('performance.feedback.overall')}</span>
                                                <span>{t('performance.feedback.peoples')}</span>
                                            </div>
                                            <div className="space-y-2">
                                                <div className="flex justify-between items-center">
                                                    <div className="flex items-center gap-2">
                                                        <span>😍</span>
                                                        <span>{t('performance.feedback.lovedIt')}</span>
                                                    </div>
                                                    <span className="font-semibold">{performanceData.overallFeedback?.lovedIt || 0}</span>
                                                </div>
                                                <div className="flex justify-between items-center">
                                                    <div className="flex items-center gap-2">
                                                        <span>😊</span>
                                                        <span>{t('performance.feedback.good')}</span>
                                                    </div>
                                                    <span className="font-semibold">{performanceData.overallFeedback?.good || 0}</span>
                                                </div>
                                                <div className="flex justify-between items-center">
                                                    <div className="flex items-center gap-2">
                                                        <span>😐</span>
                                                        <span>{t('performance.feedback.average')}</span>
                                                    </div>
                                                    <span className="font-semibold">{performanceData.overallFeedback?.average || 0}</span>
                                                </div>
                                                <div className="flex justify-between items-center">
                                                    <div className="flex items-center gap-2">
                                                        <span>😕</span>
                                                        <span>{t('performance.feedback.bad')}</span>
                                                    </div>
                                                    <span className="font-semibold">{performanceData.overallFeedback?.bad || 0}</span>
                                                </div>
                                                <div className="flex justify-between items-center">
                                                    <div className="flex items-center gap-2">
                                                        <span>😡</span>
                                                        <span>{t('performance.feedback.worst')}</span>
                                                    </div>
                                                    <span className="font-semibold">{performanceData.overallFeedback?.worst || 0}</span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Category Feedback */}
                                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                            <div className="bg-white rounded-xl h-[100px] sm:h-[112px] p-3 sm:p-4 shadow-xl">
                                                <p className="text-xs sm:text-sm font-medium mb-1">{t('performance.feedback.staffBehavior')}</p>
                                                <div className="flex items-center gap-2 text-sm sm:text-lg font-semibold">
                                                    <span>😍</span>
                                                    <span>{performanceData.staffBehavior || 'N/A'}</span>
                                                </div>
                                            </div>
                                            <div className="bg-white rounded-xl h-[100px] sm:h-[112px] p-3 sm:p-4 shadow-xl">
                                                <p className="text-xs sm:text-sm font-medium mb-1">{t('performance.feedback.waitingTime')}</p>
                                                <div className="flex items-center gap-2 text-sm sm:text-lg font-semibold">
                                                    <span>😍</span>
                                                    <span>{performanceData.waitingTime || 'N/A'}</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Feedback Table */}
                                    <div className="mt-6">
                                        <div className="overflow-x-auto rounded-xl border border-gray-200">
                                            <table className="min-w-full text-xs sm:text-sm font-[Poppins] text-left">
                                                <thead style={{
                                                    background: 'linear-gradient(180deg, rgba(106, 27, 154, 0.1) 0%, rgba(211, 47, 47, 0.1) 100%)'
                                                }} className="text-[#333]">
                                                    <tr>
                                                        <th className="py-2 px-2 sm:px-4">{t('performance.feedback.table.hash')}</th>
                                                        <th className="py-2 px-2 sm:px-4">{t('performance.feedback.table.feedback')}</th>
                                                        <th className="py-2 px-2 sm:px-4 hidden sm:table-cell">{t('performance.feedback.table.orderId')}</th>
                                                        <th className="py-2 px-2 sm:px-4 hidden sm:table-cell">{t('performance.feedback.table.date')}</th>
                                                        <th className="py-2 px-2 sm:px-4 hidden sm:table-cell">{t('performance.feedback.table.amount')}</th>
                                                        <th className="py-2 px-2 sm:px-4">{t('performance.feedback.table.ratings')}</th>
                                                        <th className="py-2 px-2 sm:px-4 hidden sm:table-cell">{t('performance.feedback.table.recommend')}</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="bg-white">
                                                    {performanceData.feedbacks && performanceData.feedbacks.length > 0 ? (
                                                        performanceData.feedbacks.map((feedback, idx) => (
                                                            <tr key={idx} className="border-t border-gray-100">
                                                                <td className="py-2 px-2 sm:px-4">{String(idx + 1).padStart(2, '0')}</td>
                                                                <td className="py-2 px-2 sm:px-4">{feedback.comment}</td>
                                                                <td className="py-2 px-2 sm:px-4 hidden sm:table-cell">#{feedback.orderId}</td>
                                                                <td className="py-2 px-2 sm:px-4 hidden sm:table-cell">{feedback.date}</td>
                                                                <td className="py-2 px-2 sm:px-4 hidden sm:table-cell">{feedback.amount} {feedback.currency}</td>
                                                                <td className="py-2 px-2 sm:px-4 flex items-center gap-1 text-yellow-500">
                                                                    <FaStar /> {feedback.rating}
                                                                </td>
                                                                <td className="py-2 px-2 sm:px-4 text-green-600 font-medium hidden sm:table-cell">
                                                                    {feedback.willRecommend ? 'Yes' : 'No'}
                                                                </td>
                                                            </tr>
                                                        ))
                                                    ) : (
                                                        <tr>
                                                            <td colSpan="7" className="py-8 text-center text-gray-500">
                                                                {t('performance.feedback.noFeedback')}
                                                            </td>
                                                        </tr>
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="text-center py-12 text-gray-500">
                                <p>{t('performance.noData')}</p>
                            </div>
                        )
                    )}
                </div>
            </div>

            {isEditModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
                    <form
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="edit-employee-title"
                        onSubmit={handleEditSave}
                        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-8"
                    >
                        <div className="mb-6">
                            <h2 id="edit-employee-title" className="text-xl font-bold text-gray-900">
                                {t('performance.editTitle', 'Edit employee details')}
                            </h2>
                            <p className="mt-1 text-sm text-gray-500">
                                {t('performance.editDescription', 'Update employee information and access permissions.')}
                            </p>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            {[
                                ['first_name', 'firstName', 'text'],
                                ['last_name', 'lastName', 'text'],
                                ['email', 'email', 'email'],
                                ['phone', 'phone', 'tel'],
                                ['role', 'role', 'text'],
                                ['responsibility', 'responsibility', 'text']
                            ].map(([field, label, type]) => (
                                <label key={field} className="block space-y-1.5 text-sm font-medium text-gray-700">
                                    <span>{t(`performance.editFields.${label}`, t(`performance.labels.${label}`))}</span>
                                    <input
                                        autoFocus={field === 'first_name'}
                                        type={type}
                                        required={['first_name', 'last_name', 'email'].includes(field)}
                                        value={editFormData[field]}
                                        onChange={(event) => setEditFormData((current) => ({
                                            ...current,
                                            [field]: event.target.value
                                        }))}
                                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-800 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-200"
                                    />
                                </label>
                            ))}
                        </div>

                        <fieldset className="mt-6 rounded-xl border border-gray-200 p-4">
                            <legend className="px-1 text-sm font-semibold text-gray-800">
                                {t('performance.permissions', 'Permissions')}
                            </legend>
                            <div className="mt-2 space-y-4">
                                {PERMISSION_GROUPS.map((group) => {
                                    const GroupIcon = group.Icon;
                                    const groupPermissions = EMPLOYEE_PERMISSION_OPTIONS.filter(
                                        (permission) => (permission.group || permission.panel) === group.panel
                                    );
                                    if (groupPermissions.length === 0) return null;

                                    return (
                                        <fieldset
                                            key={group.panel}
                                            className={`min-w-0 rounded-xl border p-3 sm:p-4 ${group.borderClass}`}
                                        >
                                            <legend className="px-1">
                                                <span className={`inline-flex items-center gap-2 rounded-md bg-white px-2 py-1 text-sm font-semibold shadow-sm ${group.headingClass}`}>
                                                    <GroupIcon size={16} aria-hidden="true" />
                                                    {t(group.titleKey, group.title)}
                                                </span>
                                            </legend>
                                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                                                {groupPermissions.map((permission) => {
                                                    const isChecked = editFormData.permissions.includes(permission.value);
                                                    return (
                                                        <label
                                                            key={permission.value}
                                                            className={`flex min-w-0 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm text-gray-700 transition-colors hover:border-gray-300 ${isChecked ? group.selectedClass : 'border-transparent bg-white/60'}`}
                                                        >
                                                            <input
                                                                type="checkbox"
                                                                checked={isChecked}
                                                                onChange={(event) => handleEditPermissionChange(permission.value, event.target.checked)}
                                                                className="h-4 w-4 shrink-0 accent-purple-700"
                                                            />
                                                            <span className="min-w-0 break-words">
                                                                {t(`create.permissionOptions.${permission.translationKey}`, permission.value)}
                                                            </span>
                                                        </label>
                                                    );
                                                })}
                                            </div>
                                        </fieldset>
                                    );
                                })}
                            </div>
                        </fieldset>

                        <div className="mt-8 flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setIsEditModalOpen(false)}
                                disabled={updateEmployeeMutation.isPending}
                                className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
                            >
                                {t('performance.cancelEdit', 'Cancel')}
                            </button>
                            <button
                                type="submit"
                                disabled={updateEmployeeMutation.isPending}
                                className="rounded-lg bg-gradient-to-r from-purple-800 to-rose-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {updateEmployeeMutation.isPending
                                    ? t('performance.savingEdit', 'Saving...')
                                    : t('performance.saveEdit', 'Save changes')}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" style={{ fontFamily: 'Poppins' }}>
                    <div className="bg-white rounded-3xl shadow-2xl w-[90%] max-w-[450px] p-8 text-center animate-in fade-in zoom-in duration-200">
                        
                        {/* Red Exclamation Icon */}
                        <div className="mx-auto flex items-center justify-center w-14 h-14 rounded-full bg-[#FCE8E8] mb-5">
                            <div className="flex items-center justify-center w-8 h-8 rounded-full bg-[#C21D00] text-white font-bold text-xl">
                                !
                            </div>
                        </div>

                        {/* Text Content */}
                        <h3 className="text-[22px] font-semibold text-black mb-2">
                            Are you Sure?
                        </h3>
                        <p className="text-[16px] text-gray-800 mb-8">
                            This is an Irreversible Process?
                        </p>

                        {/* Action Buttons */}
                        <div className="flex items-center justify-center gap-4">
                            <button
                                onClick={() => setIsModalOpen(false)}
                                disabled={isDeleting}
                                className="flex-1 px-4 py-2.5 border border-gray-300 rounded-md text-gray-700 font-medium text-[14px] hover:bg-gray-50 transition"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleDeleteConfirm}
                                disabled={isDeleting}
                                className="flex-1 px-4 py-2.5 bg-[#C21D00] text-white rounded-md font-medium text-[14px] hover:bg-red-700 transition disabled:opacity-70 flex justify-center items-center"
                            >
                                {isDeleting ? 'Deleting...' : 'Delete Employee'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    )
}

export default Performance