import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import employeeService from '../../services/employeeService';

export const EMPLOYEE_KEYS = {
    AUTHENTICATED_USER: ['authenticatedUser'],
    STATISTICS: ['employeeStatistics'],
    ROLES: ['employeeRoles'],
    RESTAURANT_ROLE_TEMPLATES: ['restaurantRoleTemplates'],
    CATEGORIES: ['employeeCategories'],
    BY_ROLE: (role, search = '') => ['employeesByRole', role, search],
    DETAILS: (id) => ['employeeDetails', id],
    PERFORMANCE: (id) => ['employeePerformance', id],
    RESPONSIBILITIES: ['employeeResponsibilities'],
};

const normalizeRestaurantRoleTemplates = (response) => {
    const data = response?.data?.data ?? response?.data ?? response;
    const templates = Array.isArray(data)
        ? data
        : data?.role_templates
            ?? data?.roles
            ?? data?.templates;
    return Array.isArray(templates) ? templates : [];
};

export const useRestaurantRoleTemplates = (includeInactive = false, options = {}) => {
    return useQuery({
        queryKey: [...EMPLOYEE_KEYS.RESTAURANT_ROLE_TEMPLATES, includeInactive],
        queryFn: async () => normalizeRestaurantRoleTemplates(
            await employeeService.getRestaurantRoleTemplates(includeInactive)
        ),
        retry: false,
        ...options
    });
};

const invalidateRestaurantRoleTemplates = (queryClient) => {
    queryClient.invalidateQueries({ queryKey: EMPLOYEE_KEYS.RESTAURANT_ROLE_TEMPLATES });
};

export const useCreateRestaurantRoleTemplate = (options = {}) => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (data) => employeeService.createRestaurantRoleTemplate(data),
        onSuccess: () => invalidateRestaurantRoleTemplates(queryClient),
        ...options
    });
};

export const useUpdateRestaurantRoleTemplate = (options = {}) => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ id, data }) => employeeService.updateRestaurantRoleTemplate(id, data),
        onSuccess: () => invalidateRestaurantRoleTemplates(queryClient),
        ...options
    });
};

export const useDeactivateRestaurantRoleTemplate = (options = {}) => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id) => employeeService.deactivateRestaurantRoleTemplate(id),
        onSuccess: () => invalidateRestaurantRoleTemplates(queryClient),
        ...options
    });
};

export const useAuthenticatedUser = (options = {}) => {
    return useQuery({
        queryKey: EMPLOYEE_KEYS.AUTHENTICATED_USER,
        queryFn: async () => {
            const response = await employeeService.getUserByAuth();
            const data = response?.data?.data ?? response?.data ?? response;
            return data?.user ?? data;
        },
        retry: false,
        ...options
    });
};

const normalizeEmployeeCategories = (response) => {
    const data = response?.data?.data ?? response?.data ?? response;
    const categories = Array.isArray(data) ? data : data?.categories;
    return Array.isArray(categories) ? categories : [];
};

const invalidateEmployeeCategoryData = (queryClient) => {
    queryClient.invalidateQueries({ queryKey: EMPLOYEE_KEYS.CATEGORIES });
    queryClient.invalidateQueries({ queryKey: EMPLOYEE_KEYS.STATISTICS });
};

export const useEmployeeCategories = (includeInactive = false, options = {}) => {
    return useQuery({
        queryKey: [...EMPLOYEE_KEYS.CATEGORIES, includeInactive],
        queryFn: async () => normalizeEmployeeCategories(
            await employeeService.getEmployeeCategories(includeInactive)
        ),
        retry: false,
        ...options
    });
};

export const useCreateEmployeeCategory = (options = {}) => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (data) => employeeService.createEmployeeCategory(data),
        onSuccess: () => invalidateEmployeeCategoryData(queryClient),
        ...options
    });
};

export const useUpdateEmployeeCategory = (options = {}) => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ id, data }) => employeeService.updateEmployeeCategory(id, data),
        onSuccess: () => invalidateEmployeeCategoryData(queryClient),
        ...options
    });
};

export const useDeactivateEmployeeCategory = (options = {}) => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id) => employeeService.deactivateEmployeeCategory(id),
        onSuccess: () => invalidateEmployeeCategoryData(queryClient),
        ...options
    });
};

/**
 * Hook to fetch restaurant employee statistics
 */
export const useEmployeeStatistics = (options = {}) => {
    return useQuery({
        queryKey: EMPLOYEE_KEYS.STATISTICS,
        queryFn: async () => {
            const res = await employeeService.getEmployeeStatistics();
            return res?.data || res || null;
        },
        retry: false,
        ...options
    });
};

/**
 * Hook to fetch employee roles by auth (account-access roles)
 */
export const useEmployeeRoles = (options = {}) => {
    return useQuery({
        queryKey: EMPLOYEE_KEYS.ROLES,
        queryFn: async () => {
            const response = await employeeService.getRolesByAuth();
            if (response && (response.success || response.data)) {
                return response.data || response || [];
            }
            return [];
        },
        retry: false,
        ...options
    });
};

/**
 * Hook to fetch employee job roles (GET /api/v1/employee/roles)
 */
export const useJobRoles = (options = {}) => {
    return useQuery({
        queryKey: ['employeeJobRoles'],
        queryFn: async () => {
            const response = await employeeService.getEmployeeRoles();
            if (response && (response.success || response.data)) {
                return response.data || response || [];
            } else if (Array.isArray(response)) {
                return response;
            }
            return [];
        },
        retry: false,
        staleTime: 10 * 60 * 1000,
        ...options
    });
};

/**
 * Hook to fetch employees by role and optional search
 */
export const useEmployeesByRole = (role, searchTerm = '', options = {}) => {
    return useQuery({
        queryKey: EMPLOYEE_KEYS.BY_ROLE(role, searchTerm),
        queryFn: async () => {
            if (searchTerm && searchTerm.trim()) {
                const searchRes = await employeeService.searchEmployees({ query: searchTerm, role });
                const list = searchRes?.data || (Array.isArray(searchRes) ? searchRes : []);
                return Array.isArray(list) ? list : [];
            }
            const empResponse = await employeeService.getEmployeesByRole(role);
            if (empResponse && empResponse.success) {
                return empResponse.data || empResponse.employees || [];
            } else if (Array.isArray(empResponse)) {
                return empResponse;
            }
            return [];
        },
        retry: false,
        ...options
    });
};

/**
 * Hook to fetch single employee details by ID
 */
export const useEmployeeDetails = (id, options = {}) => {
    return useQuery({
        queryKey: EMPLOYEE_KEYS.DETAILS(id),
        queryFn: async () => {
            if (!id) return null;
            const res = await employeeService.getEmployeeById(id);
            return res?.data || res || null;
        },
        enabled: Boolean(id),
        ...options
    });
};

/**
 * Hook to fetch employee performance metrics by ID
 */
export const useEmployeePerformance = (id, options = {}) => {
    return useQuery({
        queryKey: EMPLOYEE_KEYS.PERFORMANCE(id),
        queryFn: async () => {
            if (!id) return null;
            const res = await employeeService.getEmployeePerformance(id);
            return res?.data || res || null;
        },
        enabled: Boolean(id),
        ...options
    });
};

/**
 * Mutation hook to search employees on demand
 */
export const useSearchEmployeesMutation = (options = {}) => {
    return useMutation({
        mutationFn: async (params) => {
            const res = await employeeService.searchEmployees(params);
            return res?.data || (Array.isArray(res) ? res : []);
        },
        ...options
    });
};

/**
 * Hook to create a new employee
 */
export const useCreateEmployee = (options = {}) => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (data) => employeeService.createEmployee(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: EMPLOYEE_KEYS.ROLES });
            queryClient.invalidateQueries({ queryKey: ['allEmployees'] });
            queryClient.invalidateQueries({ queryKey: EMPLOYEE_KEYS.STATISTICS });
        },
        ...options
    });
};

export const useResendEmployeeInvitation = (options = {}) => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id) => employeeService.resendEmployeeInvitation(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['allEmployees'] });
        },
        ...options
    });
};

/**
 * Hook to create a new responsibility
 */
export const useCreateResponsibility = (options = {}) => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (data) => employeeService.createResponsibility(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: EMPLOYEE_KEYS.RESPONSIBILITIES });
        },
        ...options
    });
};

/**
 * Hook to update an employee
 */
export const useUpdateEmployee = (options = {}) => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (data) => employeeService.updateEmployee(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: EMPLOYEE_KEYS.ROLES });
            queryClient.invalidateQueries({ queryKey: ['allEmployees'] });
        },
        ...options
    });
};

/**
 * Hook to delete an employee
 */
export const useDeleteEmployee = (options = {}) => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id) => employeeService.deleteEmployee(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: EMPLOYEE_KEYS.ROLES });
            queryClient.invalidateQueries({ queryKey: ['allEmployees'] });
            queryClient.invalidateQueries({ queryKey: EMPLOYEE_KEYS.STATISTICS });
        },
        ...options
    });
};
