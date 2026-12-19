import React, { useState, useMemo, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { FiEdit2, FiPlus, FiCheckCircle, FiShield, FiCreditCard, FiExternalLink, FiKey } from 'react-icons/fi';
import { FaTimes } from 'react-icons/fa';
import { toast } from 'react-toastify';
import useAuthStore from '../../store/authStore';
import { useAuthenticatedUser } from '../../hooks/queries/useEmployee';
import { gatewayPaymentsApi } from '../../api/gatewayPayments.api';
import {
    useMerchantPaymentConfigs,
    useSaveMerchantPaymentConfig,
    usePaymentGateways,
    useStripeConnectStatus
} from '../../hooks/queries/usePaymentIntegrations';
import { useRestaurant } from '../../hooks/queries/usePos';
import { useDevices } from '../../hooks/queries/useDevices';
import {
    usePaymentOptionsAuth,
    useCreatePaymentOption,
    useUpdatePaymentOption,
    usePaymentTypes
} from '../../hooks/queries/usePaymentTypes';
import { findPaymentOption } from '../../utils/paymentOptions';
import {
    getMobileMoneyGatewayKey,
    isMobileMoneyCheckVerified,
    isMobileMoneyGatewayEnabledResponse
} from '../../utils/mobileMoneyProviders';
import {
    findMatchingGatewayConfig,
    getPublicHttpsOrigin
} from '../../utils/paymentConnector';
import {
    getRestaurantBusinessCountryCode,
    getStripeConnectErrorDetails,
    getStripeConnectErrorMessage,
    getStripeConnectState
} from '../../utils/stripeConnect';

const SUPPORTED_GATEWAYS = [
    {
        key: 'ACQUIRING_BANK',
        name: 'Bank Card Acquiring (Z500C Terminal)',
        category: 'card',
        icon: FiCreditCard,
        description: 'Settlement account for Android Z500C POS terminal Visa & Mastercard payments'
    }
];

const DEFAULT_MOBILE_MONEY_SCOPES = [
    { country: 'CI', provider: 'mtn' },
    { country: 'CI', provider: 'wave' },
    { country: 'CI', provider: 'orange' },
    { country: 'TG', provider: 'moov' }
];
const GATEWAY_ENVIRONMENTS = ['test', 'live'];
const getAuthenticatedRestaurantId = (user) => {
    const restaurant = user?.Restaurant_id
        ?? user?.restaurant_id
        ?? user?.Store_id
        ?? user?.store_id
        ?? user?.restaurantId
        ?? user?.storeId
        ?? user?.restaurant
        ?? user?.store;
    const id = restaurant && typeof restaurant === 'object'
        ? restaurant.Restaurant_id
            ?? restaurant.restaurant_id
            ?? restaurant.Store_id
            ?? restaurant.store_id
            ?? restaurant.id
            ?? restaurant._id
        : restaurant;
    return (typeof id === 'string' || typeof id === 'number') && String(id).trim()
        ? id
        : '';
};
const getGatewayConfigKey = (restaurantId, gateway) =>
    getMobileMoneyGatewayKey({
        restaurantId,
        country: gateway.country,
        provider: gateway.provider,
        environment: gateway.environment
    });

const isEnabled = (value) => (
    value === true
    || value === 1
    || ['true', '1'].includes(String(value).toLowerCase())
);

const getDeviceActiveState = (device) => {
    const active = device?.isActive ?? device?.Status ?? true;
    return !['false', 'inactive', 'disabled', '0'].includes(String(active).toLowerCase());
};

const getDeviceBridgeLastSeen = (device) => (
    device?.Bridge_Connected_At || device?.bridge_connected_at || device?.bridgeConnectedAt || null
);
const isTerminalBridgeConnected = (device) => isEnabled(
    device?.bridge_connected ?? device?.Bridge_Connected ?? device?.isConnected
);

export default function MerchantGatewaysSection() {
    const { t } = useTranslation('settings');
    const navigate = useNavigate();
    const userRole = useAuthStore((state) => state.userRole);
    const isPlatformAdmin = /admin/i.test(String(userRole || '')) && !/restaurant/i.test(String(userRole || ''));
    const { data: configs = [] } = useMerchantPaymentConfigs();
    const {
        data: gatewayData = { configs: [], providers: [] },
        isLoading: isLoadingGateways,
        isError: isGatewayListError,
        refetch: refetchGateways
    } = usePaymentGateways({ enabled: !isPlatformAdmin });
    const {
        data: stripeConnectStatus = {},
        isLoading: isStripeConnectStatusLoading,
        isFetching: isStripeConnectStatusFetching,
        isError: isStripeConnectStatusError,
        error: stripeConnectStatusError,
        refetch: refetchStripeConnect
    } = useStripeConnectStatus();
    const { data: restaurantData } = useRestaurant();
    const authUser = useAuthStore((state) => state.user);
    const { data: authenticatedUser } = useAuthenticatedUser({ enabled: !isPlatformAdmin });
    const { data: allDevices = [] } = useDevices();
    const { data: paymentOptionsData = [], isLoading: isLoadingPaymentOptions } = usePaymentOptionsAuth();
    const { data: paymentTypes = [], isLoading: isLoadingPaymentTypes } = usePaymentTypes();
    const saveConfigMutation = useSaveMerchantPaymentConfig();
    const createCashOptionMutation = useCreatePaymentOption();
    const createCardOptionMutation = useCreatePaymentOption();
    const updateCashOptionMutation = useUpdatePaymentOption();
    const updateCardOptionMutation = useUpdatePaymentOption();
    const [connectorForm, setConnectorForm] = useState({
        merchantAccountId: '',
        connectorUrl: '',
        connectorToken: ''
    });
    const [stripeCountry, setStripeCountry] = useState(
        getRestaurantBusinessCountryCode(restaurantData)
    );
    const [stripeBusinessType, setStripeBusinessType] = useState('company');
    const [stripeOnboardingPending, setStripeOnboardingPending] = useState(false);
    const [stripeOnboardingError, setStripeOnboardingError] = useState('');
    const [gatewayChecks, setGatewayChecks] = useState({});
    const [selectedMobileMoneyKey, setSelectedMobileMoneyKey] = useState(null);
    const [adminRestaurantId, setAdminRestaurantId] = useState('');
    const authenticatedRestaurantId = [
        getAuthenticatedRestaurantId(authenticatedUser),
        getAuthenticatedRestaurantId(restaurantData),
        getAuthenticatedRestaurantId(authUser)
    ].find((id) => id !== '') ?? '';
    const gatewayRestaurantId = isPlatformAdmin
        ? adminRestaurantId.trim()
        : authenticatedRestaurantId;
    const gatewayUiScope = isPlatformAdmin ? 'platform-admin' : 'restaurant';
    const restaurantCountryCode = getRestaurantBusinessCountryCode(restaurantData);
    const stripeConnectState = getStripeConnectState(stripeConnectStatus);
    const stripeConnected = stripeConnectState === 'connected';
    const stripeRequirements = stripeConnectStatus?.requirements || {};
    const stripeOutstandingRequirements = [
        ...(Array.isArray(stripeRequirements.currently_due) ? stripeRequirements.currently_due : []),
        ...(Array.isArray(stripeRequirements.past_due) ? stripeRequirements.past_due : [])
    ];

    useEffect(() => {
        if (restaurantCountryCode) setStripeCountry(restaurantCountryCode);
    }, [restaurantCountryCode]);

    const getGatewayErrorMessage = (error, fallback) => {
        const status = Number(error?.response?.status || error?.status);
        const token = connectorForm.connectorToken;
        const serverMessage = error?.response?.data?.message || error?.data?.message || error?.message;
        if (typeof serverMessage === 'string' && token && serverMessage.includes(token)) return fallback;
        if (status === 403) return t('gatewayConnect.restaurantConnectorForbidden');
        if (status === 404) return t('gatewayConnect.connectorNotFound');
        if (status === 409) return t('gatewayConnect.connectorConflict');
        if (status === 502) return t('gatewayConnect.connectorUnavailable');
        if (status === 503) return t('gatewayConnect.connectorCredentialsUnavailable');
        return serverMessage || fallback;
    };
    const checkGatewayMutation = useMutation({
        mutationFn: ({ country, provider, environment }) =>
            gatewayPaymentsApi.check(country, provider, environment),
        onSuccess: (response, variables) => {
            const key = getGatewayConfigKey(gatewayUiScope, variables);
            const verified = isMobileMoneyCheckVerified(response);
            if (!verified) {
                setGatewayChecks((current) => ({ ...current, [key]: false }));
                toast.error(t('gatewayConnect.checkNotReady'));
            } else {
                setGatewayChecks((current) => ({ ...current, [key]: true }));
                toast.success(t('gatewayConnect.connectionVerified'));
            }
        },
        onError: (error, variables) => {
            const key = getGatewayConfigKey(gatewayUiScope, variables);
            setGatewayChecks((current) => ({ ...current, [key]: false }));
            toast.error(getGatewayErrorMessage(error, t('gatewayConnect.checkError')));
        }
    });
    const updateGatewayMutation = useMutation({
        mutationFn: ({ country, provider, environment, enabled }) =>
            gatewayPaymentsApi.update(country, provider, environment, {
                ...(enabled ? { credential_source: 'connector' } : {}),
                enabled
            }),
        onSuccess: async (response, variables) => {
            const refreshed = await refetchGateways();
            const savedConfig = findMatchingGatewayConfig(refreshed.data?.configs, variables);
            const enabled = isEnabled(savedConfig?.enabled);
            if (enabled === variables.enabled && (!variables.enabled || isMobileMoneyGatewayEnabledResponse(response))) {
                toast.success(variables.enabled
                    ? t('gatewayConnect.enabled')
                    : t('gatewayConnect.disabled'));
            } else {
                toast.error(t(
                    'gatewayConnect.enableNotConfirmed',
                    'The gateway was not confirmed enabled. Recheck and try again.'
                ));
            }
        },
        onError: async (error) => {
            await refetchGateways();
            toast.error(getGatewayErrorMessage(error, t('gatewayConnect.updateError')));
        }
    });
    const provisionGatewayMutation = useMutation({
        mutationFn: () => {
            const connectorOrigin = getPublicHttpsOrigin(connectorForm.connectorUrl);
            if (!connectorOrigin) {
                throw new Error(t('gatewayConnect.connectorHttpsRequired'));
            }
            if (!gatewayRestaurantId) {
                throw new Error(t(isPlatformAdmin
                    ? 'gatewayConnect.adminRestaurantIdRequired'
                    : 'gatewayConnect.restaurantIdUnavailable'));
            }
            if (!connectorForm.merchantAccountId.trim() || !connectorForm.connectorToken.trim()) {
                throw new Error(t('gatewayConnect.connectorCredentialsRequired'));
            }
            return gatewayPaymentsApi.provisionConnector(
                gatewayRestaurantId,
                selectedMobileMoneyGateway.country,
                selectedMobileMoneyGateway.provider,
                selectedMobileMoneyGateway.environment,
                {
                    merchant_account_id: connectorForm.merchantAccountId.trim(),
                    connector_url: connectorOrigin,
                    connector_token: connectorForm.connectorToken
                }
            );
        },
        onSuccess: async () => {
            const selectedGateway = selectedMobileMoneyGateway;
            const key = selectedGateway?.key;
            setConnectorForm({ merchantAccountId: '', connectorUrl: '', connectorToken: '' });
            setGatewayChecks((current) => ({ ...current, [key]: false }));
            if (isPlatformAdmin) {
                setAdminRestaurantId('');
                setSelectedMobileMoneyKey(null);
                toast.success(t('gatewayConnect.connectorSavedDisabled'));
                return;
            }
            const refreshed = await refetchGateways();
            const savedConfig = findMatchingGatewayConfig(refreshed.data?.configs, selectedGateway || {});
            if (!savedConfig) {
                toast.error(t('gatewayConnect.gatewayRefreshError'));
                return;
            }
            setSelectedMobileMoneyKey(null);
            toast.success(t('gatewayConnect.connectorSavedDisabled'));
        },
        onError: (error) => toast.error(getGatewayErrorMessage(error, t('gatewayConnect.provisionError')))
    });

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedProvider, setSelectedProvider] = useState(null);
    const [formData, setFormData] = useState({
        provider: 'ACQUIRING_BANK',
        merchant_account_id: '',
        display_name: '',
        currency: restaurantData?.currency || '',
        webhook_secret: '',
        enabled: true
    });

    const activeCurrency = restaurantData?.currency || '';

    // Terminals registered in My Devices
    const posTerminals = useMemo(() => {
        return allDevices.filter((d) => 
            d.type === 'POS Terminal' || 
            d.Devices_ModelNo === 'Z500C' || 
            String(d.Serial_Number || '').toUpperCase().startsWith('Z500') ||
            String(d.Name || d.device_name || '').toLowerCase().includes('terminal')
        );
    }, [allDevices]);

    const optionSources = useMemo(() => [
        ...(Array.isArray(paymentOptionsData) ? paymentOptionsData : []),
        ...(Array.isArray(paymentTypes) ? paymentTypes : [])
    ], [paymentOptionsData, paymentTypes]);
    const isPaymentOptionLookupPending = isLoadingPaymentOptions && isLoadingPaymentTypes;
    const cardOption = findPaymentOption(optionSources, 'credit card')
        || findPaymentOption(optionSources, 'card');
    const cashOption = findPaymentOption(optionSources, 'cash');
    const hasCardOption = Boolean(cardOption?.enabled && cardOption.id);
    const hasCashOption = Boolean(cashOption?.enabled && cashOption.id);
    const primaryTerminal = posTerminals.find((device) => (
        getDeviceActiveState(device)
        && !isEnabled(device?.isLocked)
        && isTerminalBridgeConnected(device)
    )) || posTerminals.find((device) => getDeviceActiveState(device)) || posTerminals[0];
    const terminalBridgeLastSeen = getDeviceBridgeLastSeen(primaryTerminal);
    const terminalReady = Boolean(
        primaryTerminal
        && getDeviceActiveState(primaryTerminal)
        && !isEnabled(primaryTerminal.isLocked)
        && isTerminalBridgeConnected(primaryTerminal)
    );

    const mobileMoneyRows = useMemo(() => {
        return DEFAULT_MOBILE_MONEY_SCOPES.flatMap((scope) => GATEWAY_ENVIRONMENTS.map((environment) => {
            const config = findMatchingGatewayConfig(gatewayData.configs, {
                ...scope,
                environment
            });
            return {
                ...scope,
                environment,
                config,
                enabled: config ? isEnabled(config.enabled) : false,
                key: getGatewayConfigKey(gatewayUiScope, {
                    country: scope.country,
                    provider: scope.provider,
                    environment
                })
            };
        }));
    }, [gatewayData.configs, gatewayUiScope]);

    const selectedMobileMoneyGateway = mobileMoneyRows.find(
        (gateway) => gateway.key === selectedMobileMoneyKey
    ) || null;
    const selectedMobileMoneyEffectiveEnabled = selectedMobileMoneyGateway
        ? selectedMobileMoneyGateway.enabled
        : false;

    const activeCardConfig = useMemo(() => {
        return configs.find(
            (c) => (c.provider || c.Provider || '').toUpperCase() === 'ACQUIRING_BANK'
        );
    }, [configs]);

    const generateSecret = () => {
        const bytes = new Uint8Array(32);
        window.crypto.getRandomValues(bytes);
        return `whsec_${Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
    };

    const handleSetPosOption = async (optionName, existingOption, enabled) => {
        const normalizedName = optionName.toLowerCase();
        const isCashOption = normalizedName === 'cash';
        const createMutation = isCashOption ? createCashOptionMutation : createCardOptionMutation;
        const updateMutation = isCashOption ? updateCashOptionMutation : updateCardOptionMutation;
        try {
            if (existingOption?.enabled === enabled) return;
            if (existingOption && !existingOption.id) {
                throw new Error(t('gatewayConnect.optionIdMissing'));
            }
            if (existingOption) {
                if (existingOption.usesGroupedRecord) {
                    if (enabled) {
                        await createMutation.mutateAsync({
                            PaymentOption: [{
                                option: optionName,
                                Details: optionName === 'Cash' ? 'Cash at register' : 'Z500C card terminal'
                            }],
                            Status: true
                        });
                    } else {
                        const remainingOptions = existingOption.groupedOptions.filter((_, index) => (
                            index !== existingOption.targetIndex
                        ));
                        await updateMutation.mutateAsync({
                            id: existingOption.id,
                            data: {
                                Status: remainingOptions.length > 0,
                                PaymentOption: remainingOptions
                            }
                        });
                    }
                } else {
                    await updateMutation.mutateAsync({
                        id: existingOption.id,
                        data: { Status: enabled }
                    });
                }
            } else if (enabled) {
                await createMutation.mutateAsync({
                    PaymentOption: [{
                        option: optionName,
                        Details: optionName === 'Cash' ? 'Cash at register' : 'Z500C card terminal'
                    }],
                    Status: true
                });
            } else {
                return;
            }

            toast.success(t(
                normalizedName === 'cash'
                    ? enabled ? 'gatewayConnect.cashOptionEnabled' : 'gatewayConnect.cashOptionDisabled'
                    : enabled ? 'gatewayConnect.cardOptionEnabled' : 'gatewayConnect.cardOptionDisabled'
            ));
        } catch (error) {
            toast.error(error?.response?.data?.message || error?.message || t('gatewayConnect.optionUpdateError'));
        }
    };

    const openConfigModal = (providerKey) => {
        const existing = configs.find(
            (c) => (c.provider || c.Provider || '').toUpperCase() === providerKey.toUpperCase()
        );
        const meta = SUPPORTED_GATEWAYS.find((g) => g.key === providerKey);

        setSelectedProvider(meta || { key: providerKey, name: providerKey });
        setFormData({
            provider: providerKey,
            merchant_account_id: existing?.merchant_account_id || existing?.account_id || '',
            display_name: existing?.display_name || meta?.name || '',
            currency: existing?.currency || activeCurrency,
            webhook_secret: '', // Write-only for security
            enabled: existing?.enabled !== false
        });
        setIsModalOpen(true);
    };

    const handleFormSubmit = async (e) => {
        e.preventDefault();
        if (!formData.merchant_account_id.trim()) {
            toast.error(t('gateways.errors.accountIdRequired', 'Merchant Account ID is required'));
            return;
        }

        try {
            const secretToSend = formData.webhook_secret?.trim() || generateSecret();
            const payload = {
                merchant_account_id: formData.merchant_account_id.trim(),
                display_name: formData.display_name.trim(),
                currency: formData.currency || activeCurrency,
                webhook_secret: secretToSend,
                enabled: Boolean(formData.enabled)
            };

            await saveConfigMutation.mutateAsync({
                provider: formData.provider,
                data: payload
            });

            toast.success(t('gateways.saveSuccess', 'Payment gateway configuration saved successfully'));
            setIsModalOpen(false);
            setFormData((current) => ({ ...current, webhook_secret: '' }));
        } catch (err) {
            toast.error(err?.response?.data?.message || err?.message || t('gateways.saveError', 'Failed to save configuration'));
        }
    };

    const handleStripeConnect = async () => {
        const country = restaurantCountryCode || stripeCountry.trim().toUpperCase();
        if (!country) {
            toast.error(t('gatewayConnect.stripeCountryRequired'));
            return;
        }
        setStripeOnboardingPending(true);
        setStripeOnboardingError('');
        try {
            const response = await gatewayPaymentsApi.startStripeConnectOnboarding({
                country,
                business_type: stripeBusinessType
            });
            const result = response?.data?.data ?? response?.data ?? {};
            if (!result.onboarding_url) {
                throw new Error(t('gatewayConnect.stripeUrlMissing'));
            }
            const onboardingUrl = new URL(result.onboarding_url);
            if (
                onboardingUrl.protocol !== 'https:'
                || !(onboardingUrl.hostname === 'stripe.com' || onboardingUrl.hostname.endsWith('.stripe.com'))
            ) {
                throw new Error(t('gatewayConnect.stripeUrlInvalid'));
            }
            window.location.assign(onboardingUrl.href);
        } catch (error) {
            const backendMessage = getStripeConnectErrorMessage(
                error,
                t('gatewayConnect.stripeStartError')
            );
            const status = Number(error?.response?.status || error?.status);
            const { code, requestId } = getStripeConnectErrorDetails(error);
            const isLiveHttpsConfigurationError = status === 503
                && /stripe connect onboarding urls must use https in live mode/i.test(backendMessage);
            const isStripeConnectUnavailable = status === 503
                && code === 'stripe_connect_not_enabled';
            const message = isStripeConnectUnavailable
                ? requestId
                    ? t('gatewayConnect.stripeConnectUnavailableWithRequestId', { requestId })
                    : t('gatewayConnect.stripeConnectUnavailable')
                : isLiveHttpsConfigurationError
                ? t('gatewayConnect.stripeHttpsUrlsRequired')
                : status === 502 && requestId
                    ? t('gatewayConnect.stripeRequestLogHint', {
                        message: backendMessage,
                        requestId
                    })
                    : backendMessage;
            setStripeOnboardingError(message);
            toast.error(message);
            setStripeOnboardingPending(false);
        }
    };

    return (
        <div className="space-y-6">
            <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <div>
                    <h3 className="text-lg font-bold text-gray-900">
                        {t('gatewayConnect.title')}
                    </h3>
                    <p className="mt-1 text-sm text-gray-600">
                        {t('gatewayConnect.description')}
                    </p>
                </div>

                <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-4">
                    <div className="flex flex-col gap-4">
                        <div className="min-w-0">
                            <h4 className="font-semibold text-indigo-950">
                                {t('gatewayConnect.stripeTitle')}
                                <span className="ml-2 inline-flex rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-indigo-800">
                                    {isStripeConnectStatusLoading
                                        ? t('gatewayConnect.checkingStatus')
                                        : isStripeConnectStatusError
                                        ? t('gatewayConnect.statusUnavailable')
                                        : stripeConnectState === 'connected'
                                        ? t('gatewayConnect.connected')
                                        : stripeConnectState === 'incomplete'
                                        ? t('gatewayConnect.setupIncomplete')
                                        : t('gatewayConnect.notConnected')}
                                </span>
                            </h4>
                            <p className="mt-1 text-sm text-indigo-900">
                                {t('gatewayConnect.stripeDescription')}
                            </p>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="grid min-w-0 gap-2 sm:grid-cols-2">
                                <label className="sr-only" htmlFor="stripe-connect-country">
                                    {t('gatewayConnect.country')}
                                </label>
                                <input
                                    id="stripe-connect-country"
                                    value={restaurantCountryCode || stripeCountry}
                                    onChange={(event) => setStripeCountry(event.target.value)}
                                    readOnly={Boolean(restaurantCountryCode)}
                                    required={!restaurantCountryCode}
                                    pattern="[A-Za-z]{2}"
                                    maxLength={2}
                                    placeholder={t('gatewayConnect.countryPlaceholder')}
                                    autoComplete="country"
                                    className="min-w-0 w-full rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm uppercase outline-none focus:ring-2 focus:ring-indigo-400"
                                />
                                {!stripeConnected && (
                                    <>
                                        <label className="sr-only" htmlFor="stripe-business-type">
                                            {t('gatewayConnect.businessType')}
                                        </label>
                                        <select
                                            id="stripe-business-type"
                                            value={stripeBusinessType}
                                            onChange={(event) => setStripeBusinessType(event.target.value)}
                                            className="min-w-0 w-full rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400"
                                        >
                                            <option value="company">{t('gatewayConnect.company')}</option>
                                            <option value="individual">{t('gatewayConnect.individual')}</option>
                                        </select>
                                    </>
                                )}
                            </div>
                            <div className="flex min-w-0 flex-wrap items-start gap-2 sm:justify-start">
                                {!isStripeConnectStatusLoading
                                    && !isStripeConnectStatusError
                                    && !stripeConnected && (
                                        <button
                                            type="button"
                                            onClick={handleStripeConnect}
                                            disabled={stripeOnboardingPending}
                                            className="min-w-0 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:cursor-wait disabled:opacity-60"
                                        >
                                            {stripeOnboardingPending
                                                ? t('gatewayConnect.openingStripe')
                                                : stripeOnboardingError
                                                ? t('gatewayConnect.retry')
                                                : stripeConnectState === 'incomplete'
                                                ? t('gatewayConnect.continueStripeSetup')
                                                : t('gatewayConnect.connectStripe')}
                                        </button>
                                    )}
                                <button
                                    type="button"
                                    onClick={() => refetchStripeConnect()}
                                    disabled={isStripeConnectStatusFetching}
                                    className="min-w-0 rounded-lg border border-indigo-300 bg-white px-3 py-2 text-sm font-semibold text-indigo-800 hover:bg-indigo-100 disabled:opacity-60"
                                >
                                    {isStripeConnectStatusFetching
                                        ? t('gatewayConnect.checkingStatus')
                                        : t('gatewayConnect.refreshStatus')}
                                </button>
                            </div>
                        </div>
                    </div>
                    {!isStripeConnectStatusError && stripeOutstandingRequirements.length > 0 && (
                        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                            <p className="font-semibold">{t('gatewayConnect.stripeOutstandingRequirements')}</p>
                            <ul className="mt-1 list-inside list-disc">
                                {stripeOutstandingRequirements.map((requirement) => (
                                    <li key={requirement}>{requirement}</li>
                                ))}
                            </ul>
                        </div>
                    )}
                    {!isStripeConnectStatusError && stripeRequirements.disabled_reason && (
                        <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                            {t('gatewayConnect.stripeDisabledReason')}: {stripeRequirements.disabled_reason}
                        </p>
                    )}
                    {stripeOnboardingError && (
                        <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
                            {stripeOnboardingError}
                        </p>
                    )}
                    {isStripeConnectStatusLoading && (
                        <p className="mt-3 text-sm text-indigo-800" role="status">
                            {t('gatewayConnect.checkingStatus')}
                        </p>
                    )}
                    {isStripeConnectStatusError && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-3" role="alert">
                            <p className="text-sm text-red-700">
                                {stripeConnectStatusError?.response?.data?.message
                                    || stripeConnectStatusError?.data?.message
                                    || stripeConnectStatusError?.message
                                    || t('gatewayConnect.stripeStatusError')}
                            </p>
                            <button
                                type="button"
                                onClick={() => refetchStripeConnect()}
                                className="text-sm font-semibold text-indigo-800 underline underline-offset-2"
                            >
                                {t('gatewayConnect.retry')}
                            </button>
                        </div>
                    )}
                </div>

                <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="font-semibold text-gray-900">{t('gatewayConnect.mobileMoneyTitle')}</h4>
                    </div>
                    {isLoadingGateways ? (
                        <p className="rounded-lg bg-gray-50 px-3 py-4 text-sm text-gray-600" role="status">
                            {t('gatewayConnect.loading')}
                        </p>
                    ) : isGatewayListError ? (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-4 text-sm text-red-800" role="alert">
                            <span>{t('gatewayConnect.loadError')}</span>
                            <button type="button" onClick={() => refetchGateways()} className="font-semibold underline">
                                {t('gatewayConnect.retry')}
                            </button>
                        </div>
                    ) : (
                        <ul className="grid gap-3 lg:grid-cols-2">
                            {mobileMoneyRows.map(({ country, provider, environment, config, enabled, key }) => {
                                const isProvisioned = Boolean(config);
                                const checked = gatewayChecks[key] === true;
                                const effectiveEnabled = enabled;
                                return (
                                    <li key={key} className="rounded-xl border border-gray-200 bg-gray-50/60 p-4">
                                        <div className="flex flex-wrap items-start justify-between gap-3">
                                            <div>
                                                <h5 className="font-semibold text-gray-900">
                                                    {t(`gatewayConnect.providers.${provider}`, provider)} · {country}
                                                </h5>
                                                <p className="mt-1 text-xs text-gray-600">
                                                    {t('gatewayConnect.environment')}: <span className="font-semibold uppercase">{environment}</span>
                                                </p>
                                            </div>
                                            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                                effectiveEnabled
                                                    ? 'bg-emerald-100 text-emerald-800'
                                                    : checked
                                                        ? 'bg-blue-100 text-blue-800'
                                                        : 'bg-gray-200 text-gray-700'
                                            }`}>
                                                {effectiveEnabled
                                                    ? t('gatewayConnect.enabledStatus')
                                                    : isProvisioned
                                                        ? checked
                                                            ? t('gatewayConnect.connectionVerified')
                                                            : t('gatewayConnect.disabledStatus')
                                                        : t('gatewayConnect.notConnected')}
                                            </span>
                                        </div>
                                        {!isProvisioned && (
                                            <p className="mt-2 text-xs text-gray-600">
                                                {t('gatewayConnect.connectToSetUp')}
                                            </p>
                                        )}
                                        {isProvisioned && (
                                            <p className={`mt-2 text-xs ${checked ? 'text-emerald-700' : 'text-gray-500'}`}>
                                                {checked ? t('gatewayConnect.connectionVerified') : t('gatewayConnect.checkBeforeEnable')}
                                            </p>
                                        )}
                                        <div className="mt-4 flex flex-wrap gap-2">
                                            {!isProvisioned ? (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setConnectorForm({ merchantAccountId: '', connectorUrl: '', connectorToken: '' });
                                                        setAdminRestaurantId('');
                                                        setSelectedMobileMoneyKey(key);
                                                    }}
                                                    className="rounded-lg bg-indigo-700 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
                                                >
                                                    {t('gatewayConnect.connect')}
                                                </button>
                                            ) : (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={() => checkGatewayMutation.mutate({ country, provider, environment })}
                                                        disabled={checkGatewayMutation.isPending}
                                                        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                                                    >
                                                        {checkGatewayMutation.isPending
                                                            ? t('gatewayConnect.checking')
                                                            : t('gatewayConnect.check')}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => updateGatewayMutation.mutate({ country, provider, environment, enabled: !effectiveEnabled })}
                                                        disabled={updateGatewayMutation.isPending || (!effectiveEnabled && !checked)}
                                                        className={`rounded-lg px-3 py-2 text-xs font-semibold text-white disabled:opacity-50 ${effectiveEnabled ? 'bg-amber-600 hover:bg-amber-700' : 'bg-emerald-700 hover:bg-emerald-800'}`}
                                                    >
                                                        {effectiveEnabled ? t('gatewayConnect.disable') : t('gatewayConnect.enable')}
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>
            </section>
            {selectedMobileMoneyGateway && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="mobile-money-connect-title"
                        className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl"
                    >
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <h3 id="mobile-money-connect-title" className="text-lg font-bold text-gray-900">
                                    {t('gatewayConnect.connectProvider', {
                                        provider: t(
                                            `gatewayConnect.providers.${selectedMobileMoneyGateway.provider}`,
                                            selectedMobileMoneyGateway.provider
                                        )
                                    })}
                                </h3>
                                <p className="mt-1 text-sm text-gray-600">
                                    {selectedMobileMoneyGateway.country} · {selectedMobileMoneyGateway.environment.toUpperCase()}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setSelectedMobileMoneyKey(null);
                                    setConnectorForm({ merchantAccountId: '', connectorUrl: '', connectorToken: '' });
                                    setAdminRestaurantId('');
                                }}
                                aria-label={t('gatewayConnect.closeConnectDetails')}
                                className="rounded-lg px-2 py-1 text-gray-600 hover:bg-gray-100"
                            >
                                ×
                            </button>
                        </div>
                        {selectedMobileMoneyGateway.config ? (
                            <>
                                <p className="mt-4 rounded-lg bg-emerald-50 px-3 py-3 text-sm text-emerald-900">
                                    {t('gatewayConnect.gatewayFound')}
                                </p>
                                <div className="mt-4 flex flex-wrap gap-2">
                                    <button
                                        type="button"
                                        onClick={() => checkGatewayMutation.mutate(selectedMobileMoneyGateway)}
                                        disabled={checkGatewayMutation.isPending}
                                        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                                    >
                                        {checkGatewayMutation.isPending
                                            ? t('gatewayConnect.checking')
                                            : t('gatewayConnect.check')}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => updateGatewayMutation.mutate({
                                            country: selectedMobileMoneyGateway.country,
                                            provider: selectedMobileMoneyGateway.provider,
                                            environment: selectedMobileMoneyGateway.environment,
                                            enabled: !selectedMobileMoneyEffectiveEnabled
                                        })}
                                        disabled={updateGatewayMutation.isPending
                                            || (!selectedMobileMoneyEffectiveEnabled
                                                && gatewayChecks[selectedMobileMoneyGateway.key] !== true)}
                                        className={`rounded-lg px-3 py-2 text-sm font-semibold text-white disabled:opacity-50 ${
                                            selectedMobileMoneyEffectiveEnabled
                                                ? 'bg-amber-600 hover:bg-amber-700'
                                                : 'bg-emerald-700 hover:bg-emerald-800'
                                        }`}
                                    >
                                        {selectedMobileMoneyEffectiveEnabled
                                            ? t('gatewayConnect.disable')
                                            : t('gatewayConnect.enable')}
                                    </button>
                                </div>
                            </>
                        ) : (
                            <form
                                className="mt-4 space-y-4"
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    provisionGatewayMutation.mutate();
                                }}
                            >
                                {isPlatformAdmin && (
                                    <label className="block text-sm font-medium text-gray-700">
                                        {t('gatewayConnect.adminRestaurantId')}
                                        <input
                                            required
                                            autoComplete="off"
                                            value={adminRestaurantId}
                                            onChange={(event) => setAdminRestaurantId(event.target.value)}
                                            placeholder={t('gatewayConnect.adminRestaurantIdPlaceholder')}
                                            className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                                        />
                                    </label>
                                )}
                                <label className="block text-sm font-medium text-gray-700">
                                    {t('gatewayConnect.environment')}
                                    <select
                                        value={selectedMobileMoneyGateway.environment}
                                        onChange={(event) => {
                                            const target = mobileMoneyRows.find((gateway) => (
                                                gateway.country === selectedMobileMoneyGateway.country
                                                && gateway.provider === selectedMobileMoneyGateway.provider
                                                && gateway.environment === event.target.value
                                            ));
                                            if (target) setSelectedMobileMoneyKey(target.key);
                                        }}
                                        className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                                    >
                                        {GATEWAY_ENVIRONMENTS.map((environment) => (
                                            <option key={environment} value={environment}>
                                                {t(`gatewayConnect.${environment}`)}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <label className="block text-sm font-medium text-gray-700">
                                    {t('gatewayConnect.merchantWallet')}
                                    <input
                                        required
                                        autoComplete="off"
                                        value={connectorForm.merchantAccountId}
                                        onChange={(event) => setConnectorForm({
                                            ...connectorForm,
                                            merchantAccountId: event.target.value
                                        })}
                                        className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                                    />
                                </label>
                                <label className="block text-sm font-medium text-gray-700">
                                    {t('gatewayConnect.connectorUrl')}
                                    <input
                                        required
                                        type="url"
                                        autoComplete="url"
                                        value={connectorForm.connectorUrl}
                                        onChange={(event) => setConnectorForm({
                                            ...connectorForm,
                                            connectorUrl: event.target.value
                                        })}
                                        placeholder="https://connector.example.com"
                                        aria-describedby="mobile-money-connector-origin-help"
                                        className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                                    />
                                    <span id="mobile-money-connector-origin-help" className="mt-1 block text-xs text-gray-500">
                                        {t('gatewayConnect.connectorOriginHelp')}
                                    </span>
                                </label>
                                <label className="block text-sm font-medium text-gray-700">
                                    {t('gatewayConnect.connectorToken')}
                                    <input
                                        required
                                        type="password"
                                        autoComplete="new-password"
                                        value={connectorForm.connectorToken}
                                        onChange={(event) => setConnectorForm({
                                            ...connectorForm,
                                            connectorToken: event.target.value
                                        })}
                                        className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                                    />
                                </label>
                                <button
                                    type="submit"
                                    disabled={provisionGatewayMutation.isPending || !gatewayRestaurantId}
                                    className="w-full rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {provisionGatewayMutation.isPending
                                        ? t('gatewayConnect.provisioning')
                                        : t('gatewayConnect.saveConnector')}
                                </button>
                                {!gatewayRestaurantId && (
                                    <p className="text-sm text-red-700" role="alert">
                                        {t(isPlatformAdmin
                                            ? 'gatewayConnect.adminRestaurantIdRequired'
                                            : 'gatewayConnect.restaurantIdUnavailable')}
                                    </p>
                                )}
                            </form>
                        )}
                        <button
                            type="button"
                            onClick={() => {
                                setSelectedMobileMoneyKey(null);
                                setConnectorForm({ merchantAccountId: '', connectorUrl: '', connectorToken: '' });
                                setAdminRestaurantId('');
                            }}
                            className="ml-2 mt-4 rounded-lg px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-100"
                        >
                            {t('gatewayConnect.backToGateways')}
                        </button>
                    </section>
                </div>
            )}

            {/* Setup Flow Guide Banner */}
            <div className="bg-gradient-to-r from-purple-50 via-white to-pink-50 rounded-2xl border border-purple-200/80 p-5 shadow-xs">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                    <div>
                        <h4 className="text-base font-bold text-gray-900 font-poppins flex items-center gap-2">
                            <FiCreditCard className="text-purple-700" />
                            <span>{t('gateways.flowTitle', 'Card Payment & Z500C Terminal Setup Guide')}</span>
                        </h4>
                        <p className="text-xs text-gray-600 font-poppins mt-0.5">
                            {t('gateways.flowDesc', 'Follow these steps to configure your restaurant acquiring bank account, pair your physical Z500C card terminal, and enable card checkout.')}
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {/* Step 1 */}
                    <div className="bg-white rounded-xl border border-gray-200 p-3.5 flex flex-col justify-between">
                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <span className="text-[11px] font-bold text-purple-700 uppercase tracking-wider">Step 1</span>
                                {activeCardConfig?.merchant_account_id ? (
                                    <span className="inline-flex items-center gap-1 text-[11px] text-green-700 bg-green-50 px-2 py-0.5 rounded-full font-medium">
                                        <FiCheckCircle size={12} /> Configured
                                    </span>
                                ) : (
                                    <span className="text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full font-medium">
                                        Pending
                                    </span>
                                )}
                            </div>
                            <h5 className="text-xs font-semibold text-gray-900 mb-1">{t('gateways.flowStep1', '1. Merchant Account & Credentials')}</h5>
                            <p className="text-[11px] text-gray-500 leading-relaxed">
                                {t('gateways.flowStep1Desc', 'Enter your acquiring bank Merchant ID and secure webhook secret below.')}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => openConfigModal('ACQUIRING_BANK')}
                            className="mt-3 text-xs text-purple-700 hover:text-purple-900 font-semibold flex items-center gap-1 cursor-pointer"
                        >
                            <span>{activeCardConfig?.merchant_account_id ? t('gateways.editConfig', 'Edit Config') : t('gateways.configureNow', 'Configure Now')}</span>
                            <FiEdit2 size={11} />
                        </button>
                    </div>

                    {/* Step 2 */}
                    <div className="bg-white rounded-xl border border-gray-200 p-3.5 flex flex-col justify-between">
                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <span className="text-[11px] font-bold text-purple-700 uppercase tracking-wider">Step 2</span>
                                {primaryTerminal && terminalReady ? (
                                    <span className="inline-flex items-center gap-1 text-[11px] text-green-700 bg-green-50 px-2 py-0.5 rounded-full font-medium">
                                        <FiCheckCircle size={12} /> {t('gatewayConnect.bridgeConnected')}
                                    </span>
                                ) : primaryTerminal ? (
                                    <span className="text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full font-medium">
                                        {t('gatewayConnect.deviceRegistered')}
                                    </span>
                                ) : (
                                    <span className="text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full font-medium">{t('gatewayConnect.needsSetup')}</span>
                                )}
                            </div>
                            <h5 className="text-xs font-semibold text-gray-900 mb-1">{t('gateways.flowStep2', '2. Register & Pair Z500C Terminal')}</h5>
                            <p className="text-[11px] text-gray-500 leading-relaxed">
                                {t('gateways.flowStep2Desc', 'Add your device serial number in Devices & Hardware and generate a pairing token for the Android bridge.')}
                            </p>
                            {primaryTerminal && (
                                <p className="mt-2 text-[11px] text-gray-600">
                                    {t('gatewayConnect.bridgeLastSeen')}: {terminalBridgeLastSeen || t('gatewayConnect.neverConnected')}
                                </p>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={() => navigate('/dashboard/my-devices')}
                            className="mt-3 text-xs text-purple-700 hover:text-purple-900 font-semibold flex items-center gap-1 cursor-pointer"
                        >
                            <span>{t('gateways.manageDevices', 'Manage Devices & Tokens')}</span>
                            <FiExternalLink size={11} />
                        </button>
                    </div>

                    {/* Step 3 */}
                    <div className="bg-white rounded-xl border border-gray-200 p-3.5 flex flex-col justify-between">
                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <span className="text-[11px] font-bold text-purple-700 uppercase tracking-wider">Step 3</span>
                                {hasCardOption ? (
                                    <span className="inline-flex items-center gap-1 text-[11px] text-green-700 bg-green-50 px-2 py-0.5 rounded-full font-medium">
                                        <FiCheckCircle size={12} /> Active
                                    </span>
                                ) : (
                                    <span className="text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full font-medium">
                                        Pending
                                    </span>
                                )}
                            </div>
                            <h5 className="text-xs font-semibold text-gray-900 mb-1">{t('gateways.flowStep3', '3. Enable Card in POS Payment Options')}</h5>
                            <p className="text-[11px] text-gray-500 leading-relaxed">
                                {t('gateways.flowStep3Desc', 'Ensure Cashiers can select Credit Card at counter and table checkout.')}
                            </p>
                        </div>
                        {!hasCardOption ? (
                            <button
                                type="button"
                                onClick={() => handleSetPosOption('Credit Card', cardOption, true)}
                                disabled={isLoadingPaymentOptions || isLoadingPaymentTypes || createCardOptionMutation.isPending || updateCardOptionMutation.isPending}
                                className="mt-3 text-xs text-purple-700 hover:text-purple-900 font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                                <span>{updateCardOptionMutation.isPending || createCardOptionMutation.isPending
                                    ? t('gatewayConnect.enabling')
                                    : cardOption
                                        ? t('gatewayConnect.enable')
                                        : t('gateways.enableCardOption', 'Add Card Option')}</span>
                                <FiPlus size={11} />
                            </button>
                        ) : (
                            <span className="mt-3 text-xs text-gray-500 font-medium">{t('gateways.cardOptionActive', 'Card option active in POS')}</span>
                        )}
                    </div>

                    {/* Step 4 */}
                    <div className="bg-white rounded-xl border border-gray-200 p-3.5 flex flex-col justify-between">
                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <span className="text-[11px] font-bold text-purple-700 uppercase tracking-wider">Step 4</span>
                                <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${terminalReady && hasCardOption && isEnabled(activeCardConfig?.enabled) ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>
                                    {terminalReady && hasCardOption && isEnabled(activeCardConfig?.enabled)
                                        ? t('gatewayConnect.ready')
                                        : t('gatewayConnect.needsSetup')}
                                </span>
                            </div>
                            <h5 className="text-xs font-semibold text-gray-900 mb-1">{t('gateways.flowStep4', '4. Customer Pays at Counter')}</h5>
                            <p className="text-[11px] text-gray-500 leading-relaxed">
                                {t('gateways.flowStep4Desc', 'Cashier initiates payment, customer taps/inserts card on Z500C, bank adapter confirms settlement.')}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => navigate('/dashboard/pos')}
                            className="mt-3 text-xs text-purple-700 hover:text-purple-900 font-semibold flex items-center gap-1 cursor-pointer"
                        >
                            <span>Open POS Register</span>
                            <FiExternalLink size={11} />
                        </button>
                    </div>
                </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2 border-b border-gray-100">
                <div>
                    <h3 className="text-lg font-bold text-gray-900 font-poppins">
                        {t('gateways.title', 'Payment Gateways & Merchant Accounts')}
                    </h3>
                    <p className="text-xs text-gray-500 font-poppins">
                        {t('gateways.subtitle', 'Configure acquiring bank accounts for Z500C card terminals and Mobile Money merchant wallets.')}
                    </p>
                </div>
            </div>

            <section id="pos-payment-options" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <div>
                    <h3 className="text-lg font-bold text-gray-900">{t('gatewayConnect.posOptionsTitle')}</h3>
                    <p className="mt-1 text-sm text-gray-600">{t('gatewayConnect.posOptionsDescription')}</p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                    {[
                        { name: 'Cash', option: cashOption, enabled: hasCashOption },
                        { name: 'Credit Card', option: cardOption, enabled: hasCardOption }
                    ].map(({ name, option, enabled }) => (
                        <div key={name} className="flex items-center justify-between gap-4 rounded-xl border border-gray-200 bg-gray-50/60 p-4">
                            <div>
                                <h4 className="font-semibold text-gray-900">{name === 'Cash' ? t('gatewayConnect.cash') : t('gatewayConnect.creditCard')}</h4>
                                <p className={`mt-1 text-xs ${enabled ? 'text-emerald-700' : option ? 'text-amber-700' : 'text-gray-500'}`}>
                                    {enabled
                                        ? t('gatewayConnect.enabledStatus')
                                        : option
                                            ? t('gatewayConnect.disabledStatus')
                                            : t('gatewayConnect.notConfigured')}
                                </p>
                            </div>
                            {option && (
                                <button
                                    type="button"
                                    onClick={() => handleSetPosOption(name, option, !enabled)}
                                    disabled={isPaymentOptionLookupPending || (name === 'Cash'
                                        ? createCashOptionMutation.isPending || updateCashOptionMutation.isPending
                                        : createCardOptionMutation.isPending || updateCardOptionMutation.isPending)}
                                    className={`rounded-lg px-3 py-2 text-xs font-semibold text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${enabled ? 'bg-amber-600 hover:bg-amber-700' : 'bg-indigo-700 hover:bg-indigo-800'}`}
                                >
                                    {(name === 'Cash'
                                        ? createCashOptionMutation.isPending || updateCashOptionMutation.isPending
                                        : createCardOptionMutation.isPending || updateCardOptionMutation.isPending)
                                        ? t('gatewayConnect.savingOption')
                                        : enabled
                                            ? t('gatewayConnect.disable')
                                            : t('gatewayConnect.enable')}
                                </button>
                            )}
                            {!option && (
                                <button
                                    type="button"
                                    onClick={() => handleSetPosOption(name, null, true)}
                                    disabled={isLoadingPaymentOptions || isLoadingPaymentTypes || (name === 'Cash'
                                        ? createCashOptionMutation.isPending
                                        : createCardOptionMutation.isPending)}
                                    className="rounded-lg bg-indigo-700 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-50"
                                >
                                    {(name === 'Cash'
                                        ? createCashOptionMutation.isPending
                                        : createCardOptionMutation.isPending)
                                        ? t('gatewayConnect.savingOption')
                                        : t('gatewayConnect.configure')}
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            </section>

            <div className="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-5">
                <h4 className="font-semibold text-indigo-950">
                    {t('gateways.stripeName', 'Stripe Checkout')}
                    <span className="ml-2 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-indigo-800">
                        {t('gateways.platformManaged', 'Stripe Connect')}
                    </span>
                </h4>
                <p className="mt-2 text-sm text-indigo-900">
                    {t('gateways.stripeDescription', "Connect the restaurant's Stripe account before offering Stripe Checkout in POS.")}
                </p>
            </div>

            {/* Gateway Cards Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {SUPPORTED_GATEWAYS.map((gateway) => {
                    const existing = configs.find(
                        (c) => (c.provider || c.Provider || '').toUpperCase() === gateway.key.toUpperCase()
                    );
                    const isConfigured = Boolean(existing && (existing.merchant_account_id || existing.account_id));
                    const isEnabled = existing?.enabled !== false && isConfigured;
                    const Icon = gateway.icon;
                    const gatewayName = gateway.name;

                    return (
                        <div
                            key={gateway.key}
                            className={`rounded-2xl border p-5 transition-all bg-white flex flex-col justify-between ${
                                isEnabled
                                    ? 'border-green-200 shadow-xs'
                                    : isConfigured
                                    ? 'border-amber-200'
                                    : 'border-gray-200 hover:border-gray-300'
                            }`}
                        >
                            <div>
                                <div className="flex items-start justify-between gap-3 mb-2">
                                    <div className="flex items-center gap-2.5">
                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                                            gateway.category === 'card' ? 'bg-purple-100 text-purple-700' : 'bg-emerald-100 text-emerald-700'
                                        }`}>
                                            <Icon className="text-xl" />
                                        </div>
                                        <div>
                                            <h4 className="font-semibold text-gray-900 text-sm font-poppins">
                                                {gatewayName}
                                            </h4>
                                            <span className="text-[11px] font-mono text-gray-400">
                                                {gateway.key}
                                            </span>
                                        </div>
                                    </div>
                                    <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-medium font-poppins ${
                                        isEnabled
                                            ? 'bg-green-100 text-green-700'
                                            : isConfigured
                                            ? 'bg-amber-100 text-amber-700'
                                            : 'bg-gray-100 text-gray-500'
                                    }`}>
                                        {isEnabled ? t('common:active', 'Active') : isConfigured ? t('common:disabled', 'Disabled') : t('gateways.notConfigured', 'Not Configured')}
                                    </span>
                                </div>
                                {isConfigured && (
                                    <div className="bg-gray-50 rounded-lg p-2.5 text-xs text-gray-700 font-poppins space-y-1 mb-4">
                                        <div className="flex justify-between">
                                            <span className="text-gray-500">{t('gateways.accountId', 'Merchant Account ID')}:</span>
                                            <span className="font-mono font-medium">{existing.merchant_account_id || existing.account_id}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-500">{t('gateways.currency', 'Currency')}:</span>
                                            <span className="font-semibold text-gray-800">{existing.currency || activeCurrency}</span>
                                        </div>
                                    </div>
                                )}

                                {gateway.key === 'ACQUIRING_BANK' && (
                                    <div className="bg-purple-50/70 border border-purple-100 rounded-xl p-2.5 text-xs text-gray-700 font-poppins space-y-2 mb-3">
                                        <div className="flex items-center justify-between">
                                            <span className="text-gray-500 font-medium">Z500C Terminal:</span>
                                            {primaryTerminal ? (
                                                <span className="font-mono text-[11px] font-semibold text-purple-900 bg-white px-2 py-0.5 rounded border border-purple-200">
                                                    {primaryTerminal.Serial_Number || t('gatewayConnect.deviceRegistered')}
                                                </span>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => navigate('/dashboard/my-devices')}
                                                    className="text-xs text-purple-700 hover:text-purple-900 font-semibold flex items-center gap-1 cursor-pointer"
                                                >
                                                    <span>Register in Devices</span>
                                                    <FiExternalLink size={10} />
                                                </button>
                                            )}
                                        </div>
                                        <div className="flex items-center justify-between">
                                            <span className="text-gray-500 font-medium">POS Card Option:</span>
                                            {hasCardOption ? (
                                                <span className="text-[11px] text-green-700 font-semibold flex items-center gap-1">
                                                    <FiCheckCircle size={12} /> Active in POS
                                                </span>
                                            ) : (
                                                <a href="#pos-payment-options" className="text-xs text-purple-700 hover:text-purple-900 font-semibold">
                                                    {t('gatewayConnect.configure')}
                                                </a>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <button
                                type="button"
                                onClick={() => openConfigModal(gateway.key)}
                                className="w-full mt-2 py-2 px-3 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-800 font-medium text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-poppins"
                            >
                                <FiEdit2 className="text-xs" />
                                <span>{isConfigured
                                        ? t('gateways.editConfig', 'Edit Configuration')
                                        : t('gateways.configureNow', 'Configure Gateway')}</span>
                            </button>
                        </div>
                    );
                })}
            </div>

            {isModalOpen && formData.provider !== 'Stripe' && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden border border-gray-100">
                        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                            <div>
                                <h3 className="font-bold text-gray-900 text-base font-poppins">
                                    {t('gateways.modalTitle', 'Configure {{name}}', { name: selectedProvider?.name })}
                                </h3>
                                <p className="text-xs text-gray-500 font-mono mt-0.5">
                                    {formData.provider}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setIsModalOpen(false);
                                    setFormData((current) => ({ ...current, webhook_secret: '' }));
                                }}
                                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg"
                            >
                                <FaTimes size={18} />
                            </button>
                        </div>

                        <form onSubmit={handleFormSubmit} className="p-5 space-y-4 font-poppins">
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">
                                    {t('gateways.merchantAccountId', 'Merchant Account ID / Wallet ID')} *
                                </label>
                                <input
                                    type="text"
                                    required
                                    placeholder={selectedProvider?.category === 'card' ? 'e.g. ACQ-MERCHANT-001' : 'e.g. MTN-WALLET-001'}
                                    value={formData.merchant_account_id}
                                    onChange={(e) => setFormData({ ...formData, merchant_account_id: e.target.value })}
                                    className="w-full px-3.5 py-2 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">
                                    {t('gateways.displayName', 'Display Name')}
                                </label>
                                <input
                                    type="text"
                                    placeholder="e.g. Front Counter Card Account"
                                    value={formData.display_name}
                                    onChange={(e) => setFormData({ ...formData, display_name: e.target.value })}
                                    className="w-full px-3.5 py-2 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">
                                    {t('gateways.currency', 'Settlement Currency')}
                                </label>
                                <input
                                    type="text"
                                    value={formData.currency}
                                    onChange={(e) => setFormData({ ...formData, currency: e.target.value.toUpperCase() })}
                                    className="w-full px-3.5 py-2 border border-gray-300 rounded-xl text-sm uppercase focus:outline-none focus:ring-2 focus:ring-purple-500 font-mono"
                                />
                            </div>

                            <div>
                                <div className="flex items-center justify-between mb-1">
                                    <label className="block text-xs font-semibold text-gray-700">
                                        {t('gateways.webhookSecret', 'Webhook Secret')}
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => setFormData((prev) => ({ ...prev, webhook_secret: generateSecret() }))}
                                        className="text-[11px] text-purple-700 hover:text-purple-900 font-medium flex items-center gap-1 cursor-pointer"
                                    >
                                        <FiKey size={11} />
                                        <span>{t('gateways.generateSecret', 'Generate Random Secret')}</span>
                                    </button>
                                </div>
                                <input
                                    type="password"
                                    autoComplete="new-password"
                                    placeholder="e.g. whsec_a1b2c3d4e5f6..."
                                    value={formData.webhook_secret}
                                    onChange={(e) => setFormData({ ...formData, webhook_secret: e.target.value })}
                                    className="w-full px-3.5 py-2 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 font-mono"
                                />
                                <p className="text-[11px] text-gray-500 mt-1 flex items-start gap-1">
                                    <FiShield className="text-purple-600 mt-0.5 flex-shrink-0" />
                                    <span>
                                        {t('gateways.webhookNotice', 'Used by provider adapter for server-to-server confirmation. The backend saves a one-way secure hash and never returns it in plain text.')}
                                    </span>
                                </p>
                            </div>

                            <div className="flex items-center gap-2 pt-2">
                                <input
                                    type="checkbox"
                                    id="enabledToggle"
                                    checked={formData.enabled}
                                    onChange={(e) => setFormData({ ...formData, enabled: e.target.checked })}
                                    className="w-4 h-4 text-purple-600 rounded border-gray-300 focus:ring-purple-500"
                                />
                                <label htmlFor="enabledToggle" className="text-xs font-medium text-gray-800 cursor-pointer">
                                    {t('gateways.enableForCheckout', 'Enable this provider for cashier checkout')}
                                </label>
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsModalOpen(false);
                                        setFormData((current) => ({ ...current, webhook_secret: '' }));
                                    }}
                                    className="px-4 py-2 text-xs font-semibold text-gray-600 hover:text-gray-800 cursor-pointer"
                                >
                                    {t('common:cancel', 'Cancel')}
                                </button>
                                <button
                                    type="submit"
                                    disabled={saveConfigMutation.isPending}
                                    style={{
                                        background: 'linear-gradient(90deg, #6A1B9A 0%, #D32F2F 100%)'
                                    }}
                                    className="px-5 py-2 text-xs font-semibold text-white rounded-xl shadow-xs disabled:opacity-50 cursor-pointer flex items-center gap-2"
                                >
                                    {saveConfigMutation.isPending && (
                                        <svg className="animate-spin h-3.5 w-3.5 text-white" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                        </svg>
                                    )}
                                    <span>{t('common:save', 'Save Configuration')}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

        </div>
    );
}
