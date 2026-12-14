import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import authService from '../../services/authService';
import countryService from '../../services/countryService';

export const COUNTRY_QUERY_KEY = ['countries'];

const normalizeCountryList = (response) => {
    let data = response?.data?.data ?? response?.data ?? response;
    if (data && !Array.isArray(data) && Array.isArray(data.countries)) {
        data = data.countries;
    }
    return Array.isArray(data) ? data : [];
};

/**
 * Hook to fetch available countries
 */
export const useCountries = () => {
    return useQuery({
        queryKey: COUNTRY_QUERY_KEY,
        queryFn: async () => normalizeCountryList(await countryService.getAll()),
        staleTime: 1000 * 60 * 5,
        retry: 1
    });
};

export const useCreateCountry = (options = {}) => {
    const queryClient = useQueryClient();
    return useMutation({
        ...options,
        mutationFn: (country) => countryService.create(country),
        onSuccess: async (...args) => {
            await queryClient.invalidateQueries({ queryKey: COUNTRY_QUERY_KEY });
            options.onSuccess?.(...args);
        }
    });
};

export const useUpdateCountry = (options = {}) => {
    const queryClient = useQueryClient();
    return useMutation({
        ...options,
        mutationFn: (country) => countryService.update(country),
        onSuccess: async (...args) => {
            await queryClient.invalidateQueries({ queryKey: COUNTRY_QUERY_KEY });
            options.onSuccess?.(...args);
        }
    });
};

export const useDeleteCountry = (options = {}) => {
    const queryClient = useQueryClient();
    return useMutation({
        ...options,
        mutationFn: (id) => countryService.delete(id),
        onSuccess: async (...args) => {
            await queryClient.invalidateQueries({ queryKey: COUNTRY_QUERY_KEY });
            options.onSuccess?.(...args);
        }
    });
};

/**
 * Hook for user login mutation
 */
export const useLogin = (options = {}) => {
    return useMutation({
        mutationFn: ({ credentials, role }) => authService.login(credentials, role),
        ...options
    });
};

/**
 * Hook for restaurant registration mutation
 */
export const useRegisterRestaurant = (options = {}) => {
    return useMutation({
        mutationFn: (restaurantData) => authService.registerRestaurant(restaurantData),
        ...options
    });
};

/**
 * Hook for social login
 */
export const useSocialLogin = (options = {}) => {
    return useMutation({
        mutationFn: ({ provider, socialData }) => authService.loginSocial(provider, socialData),
        ...options
    });
};

/**
 * Hook for logout mutation
 */
export const useLogout = (options = {}) => {
    return useMutation({
        mutationFn: () => authService.logout(),
        ...options
    });
};

/**
 * Hook for sending OTP for forgot password
 */
export const useSendOtp = (options = {}) => {
    return useMutation({
        mutationFn: (email) => authService.sendOTP(email),
        ...options
    });
};

/**
 * Hook for resending OTP for forgot password
 */
export const useResendForgotPasswordOtp = (options = {}) => {
    return useMutation({
        mutationFn: (email) => authService.resendForgotPasswordOTP(email),
        ...options
    });
};

/**
 * Hook for verifying OTP and resetting password
 */
export const useVerifyOtpAndResetPassword = (options = {}) => {
    return useMutation({
        mutationFn: (data) => authService.verifyOTPAndResetPassword(data),
        ...options
    });
};

/**
 * Hook for changing password
 */
export const useChangePassword = (options = {}) => {
    return useMutation({
        mutationFn: (data) => authService.changePassword(data),
        ...options
    });
};

/**
 * Hook for updating user profile
 */
export const useUpdateUser = (options = {}) => {
    return useMutation({
        mutationFn: (data) => authService.updateUser(data),
        ...options
    });
};
