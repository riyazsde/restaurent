import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { 
    IoMdClose, 
    IoMdRefresh,
    IoIosCheckmarkCircle,
    IoIosAlert,
    IoIosClock
} from 'react-icons/io';
import { 
    FiCreditCard, 
    FiSmartphone, 
    FiDollarSign, 
    FiWifi, 
    FiWifiOff,
    FiCheckCircle,
    FiAlertCircle,
    FiArrowLeft
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import useAuthStore from '../../../store/authStore';
import { 
    useMerchantPaymentConfigs, 
    useStartTerminalPayment, 
    useTerminalPaymentStatus,
    useStartMobileMoneyPayment 
} from '../../../hooks/queries/usePaymentIntegrations';
import { useDevices } from '../../../hooks/queries/useDevices';
import posService from '../../../services/posService';
import { formatCurrency, roundCurrencyAmount } from '../../../utils/currencyUtils';
import { findPaymentOptionId } from '../../../utils/paymentOptions';
import {
    getStripeCheckoutUrl,
    isStripeMinimumAmountError,
    rememberStripeOrderId
} from '../../../utils/stripeCheckout';
import {
    isTerminalSuccessStatus,
    normalizeTerminalStatus,
    isTerminalFinalStatus
} from '../../../utils/terminalStatus';
import {
    buildSplitSettlementPayload,
    hasSplitSettlement,
    isSplitSettlementPaid,
    validateSplitSettlement
} from '../../../utils/posSplitSettlement';
import {
    getMobileMoneyAccountId,
    getMobileMoneyProviderConfig,
    getMobileMoneyProviderStatus,
    MOBILE_MONEY_PROVIDERS
} from '../../../utils/mobileMoneyProviders';

const getResponseData = (response) => response?.data?.data ?? response?.data ?? response;

const getErrorMessage = (error, fallback) => (
    error?.data?.message
    || error?.response?.data?.message
    || error?.message
    || fallback
);

const getOrderLineName = (item) => {
    const details = item?.Item || item?.itemDetails || item;
    return details?.item_name
        || details?.['item-name']
        || details?.Title
        || details?.Name
        || details?.name
        || '';
};

const getOrderLineQuantity = (item) => Number(
    item?.item_Quentry ?? item?.quantity ?? item?.Quantity ?? 1
);

const getTerminalSerial = (device) => (
    device?.Serial_Number || device?.serial_number || device?.serial || device?.Serial || ''
);

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
}[character]));

export default function PosCheckoutModal({
    isOpen,
    onClose,
    orderId,
    orderTotal = 0,
    currency = 'XOF',
    customer = null,
    tableName = '',
    paymentOptions = [],
    onPaymentSuccess,
    onOrderTotalsUpdated
}) {
    const { t } = useTranslation('pos');
    const navigate = useNavigate();
    const userRole = useAuthStore((state) => state.userRole);
    const isEmployee = String(userRole || '').trim().toLowerCase() === 'employee';
    const [hasSplitPlan, setHasSplitPlan] = useState(false);
    const [isLoadingSplitOrder, setIsLoadingSplitOrder] = useState(false);
    const [splitOrderLoadError, setSplitOrderLoadError] = useState('');
    const [splitStatusReady, setSplitStatusReady] = useState(false);
    const splitStatusRequestRef = useRef(0);
    const splitSettlementSectionRef = useRef(null);

    // Tabs: 'card' | 'momo' | 'cash'
    const [selectedTab, setSelectedTab] = useState('stripe');

    // Devices & Merchant Accounts
    const { data: allDevices = [], isLoading: isLoadingDevices } = useDevices();
    const {
        data: merchantConfigs = [],
        isLoading: isLoadingMerchantConfigs,
        isError: isMerchantConfigsError
    } = useMerchantPaymentConfigs();
    // Mutations
    const startTerminalMutation = useStartTerminalPayment();
    const startMobileMoneyMutation = useStartMobileMoneyPayment();

    // -------------------------------------------------------------
    // CARD PAYMENT (Z500C) STATE
    // -------------------------------------------------------------
    const posTerminals = useMemo(() => {
        return allDevices.filter((device) => {
            const status = device.Status ?? device.status;
            const isActive = (status == null || ['true', '1', 'active', 'enabled'].includes(String(status).trim().toLowerCase()))
                && !['true', '1'].includes(String(device.isLocked).trim().toLowerCase());
            const isTerminal = device.type === 'POS Terminal'
                || device.Devices_ModelNo === 'Z500C'
                || String(getTerminalSerial(device)).toUpperCase().startsWith('Z500')
                || String(device.Name || device.device_name || '').toLowerCase().includes('terminal');
            return isActive && isTerminal && Boolean(getTerminalSerial(device));
        });
    }, [allDevices]);

    const activeCardConfig = useMemo(() => merchantConfigs.find((config) => {
        const provider = String(config?.provider || config?.Provider || '').toUpperCase();
        const isEnabled = config?.enabled !== false
            && String(config?.enabled).toLowerCase() !== 'false';
        return provider === 'ACQUIRING_BANK' && isEnabled;
    }), [merchantConfigs]);

    const [selectedTerminalSerial, setSelectedTerminalSerial] = useState('');
    const [cardAttemptId, setCardAttemptId] = useState(null);
    const [cardBridgeOffline, setCardBridgeOffline] = useState(false);
    const [cardErrorMessage, setCardErrorMessage] = useState(null);
    const [cardVerificationMessage, setCardVerificationMessage] = useState('');
    const [cardOrderVerificationKey, setCardOrderVerificationKey] = useState(0);

    // Auto-select first active terminal if available
    useEffect(() => {
        if (posTerminals.length > 0 && !selectedTerminalSerial) {
            const first = getTerminalSerial(posTerminals[0]);
            if (first) setSelectedTerminalSerial(first);
        }
    }, [posTerminals, selectedTerminalSerial]);

    // Query terminal payment status when attemptId is present
    const { data: attemptStatusData } = useTerminalPaymentStatus(cardAttemptId, {
        enabled: Boolean(cardAttemptId)
    });

    const terminalStatus = normalizeTerminalStatus(attemptStatusData?.status || 'Pending');

    // Handle Card Payment Status Changes & Step 5 Order Status Verification
    useEffect(() => {
        if (!cardAttemptId || hasSplitPlan || !splitStatusReady || isLoadingSplitOrder || splitOrderLoadError) return;

        let isCancelled = false;

        const verifyFinalOrderAndComplete = async (attemptDetails = {}) => {
            try {
                const orderResponse = await posService.getOrderById(orderId);
                const orderData = getResponseData(orderResponse);
                const savedOrder = orderData?.order || orderData;
                const orderPaymentStatus = normalizeTerminalStatus(
                    savedOrder?.payment_status || savedOrder?.paymentStatus
                );

                if (!isCancelled && isTerminalSuccessStatus(orderPaymentStatus)) {
                    toast.success(t('checkoutModal.cardApproved', 'Card payment approved by acquiring bank!'));
                    onPaymentSuccess?.({
                        paymentMethod: 'Bank_Card',
                        attemptId: cardAttemptId,
                        maskedPan: attemptDetails.masked_pan,
                        cardScheme: attemptDetails.card_scheme || 'Card',
                        authCode: attemptDetails.authorization_code,
                        payment_status: 'Success'
                    });
                    return;
                }
                if (!isCancelled) {
                    setCardVerificationMessage(t(
                        'checkoutModal.cardPaymentPendingConfirmation',
                        'The terminal approved the card, but the server has not confirmed the order payment yet.'
                    ));
                }
            } catch (error) {
                if (!isCancelled) {
                    setCardVerificationMessage(getErrorMessage(
                        error,
                        t('checkoutModal.cardVerificationError', 'Unable to verify the card payment with the server.')
                    ));
                }
            }
        };

        if (isTerminalSuccessStatus(terminalStatus)) {
            verifyFinalOrderAndComplete(attemptStatusData || {});
        } else if (isTerminalFinalStatus(terminalStatus) && !isTerminalSuccessStatus(terminalStatus)) {
            setCardErrorMessage(
                attemptStatusData?.terminal_message ||
                t('checkoutModal.cardDeclined', 'Card transaction was {{status}} by terminal or acquirer.', { status: terminalStatus })
            );
        }

        return () => {
            isCancelled = true;
        };
    }, [attemptStatusData, terminalStatus, cardAttemptId, orderId, onPaymentSuccess, t, hasSplitPlan, splitStatusReady, isLoadingSplitOrder, splitOrderLoadError, cardOrderVerificationKey]);

    const handleStartCardPayment = async () => {
        if (!isEmployee) {
            toast.error(t(
                'checkoutModal.employeeAuthRequired',
                'Terminal card transactions must be started by an authenticated employee account (Cashier). Please log in with your Cashier code.'
            ));
            return;
        }
        if (isApplyingDiscount) {
            toast.error(t('checkoutModal.discountInProgress', 'Wait for the discount update to finish before starting payment.'));
            return;
        }
        if (hasSplitPlan || !splitStatusReady || isLoadingSplitOrder || splitOrderLoadError) {
            toast.error(t('checkoutModal.fullPaymentBlockedBySplit', 'A split settlement is active. Complete its outstanding shares first.'));
            return;
        }
        if (!orderId) {
            toast.error(t('checkoutModal.orderRequired', 'Order ID is missing'));
            return;
        }
        if (!selectedTerminalSerial || !posTerminals.some(
            (terminal) => String(getTerminalSerial(terminal)) === String(selectedTerminalSerial)
        )) {
            toast.error(t('checkoutModal.terminalRequired', 'Please select a Z500C terminal'));
            return;
        }

        const merchantAccountId = String(
            activeCardConfig?.merchant_account_id || activeCardConfig?.account_id || ''
        ).trim();
        if (!merchantAccountId) {
            toast.error(t(
                'checkoutModal.cardConfigRequired',
                'Configure and enable an acquiring-bank merchant account before using the card terminal.'
            ));
            return;
        }

        setCardErrorMessage(null);
        setCardVerificationMessage('');
        setCardBridgeOffline(false);

        const idempotencyKey = `ORDER-${orderId}-CARD-ATTEMPT-${Date.now()}`;

        try {
            const orderCheck = await posService.getOrderById(orderId);
            const orderInfo = getResponseData(orderCheck);
            const savedOrder = orderInfo?.order || orderInfo;
            const orderPaymentStatus = normalizeTerminalStatus(
                savedOrder?.payment_status || savedOrder?.paymentStatus
            );
            if (isTerminalSuccessStatus(orderPaymentStatus)) {
                toast.info(t('checkoutModal.cardApproved', 'Order is already marked as Paid!'));
                onPaymentSuccess?.({
                    paymentMethod: 'Bank_Card',
                    payment_status: 'Success'
                });
                return;
            }

            const orderStatus = String(
                savedOrder?.Order_Status || savedOrder?.order_status || savedOrder?.status || ''
            ).trim().toLowerCase();
            if (!['served', 'completed'].includes(orderStatus)) {
                throw new Error(t(
                    'checkoutModal.cardOrderNotReady',
                    'The order must be Served or Completed before starting a card terminal payment.'
                ));
            }

            // Step 2: Start terminal payment (POST /api/v1/employee/terminal-payments/start)
            const payload = {
                order_id: Number(orderId),
                device_serial: selectedTerminalSerial,
                provider: 'ACQUIRING_BANK',
                merchant_account_id: merchantAccountId
            };

            const response = await startTerminalMutation.mutateAsync({
                payload,
                idempotencyKey
            });
            const responseData = response?.data ?? response;
            const attemptId = responseData?.attempt_id || responseData?.terminal_request?.attempt_id;
            const bridgeConnected = responseData?.bridge_connected;

            if (bridgeConnected === false) {
                setCardBridgeOffline(true);
                toast.warn(t('checkoutModal.bridgeOfflineWarn', 'POS Terminal is offline. Ensure Android bridge is paired.'));
                return;
            }

            if (!attemptId) {
                throw new Error(t(
                    'checkoutModal.cardAttemptMissing',
                    'The terminal service did not return a payment attempt ID.'
                ));
            }
            setCardAttemptId(attemptId);
        } catch (err) {
            let msg = err?.response?.data?.message || err?.message || t('checkoutModal.cardStartError', 'Failed to start card payment');
            if (typeof msg === 'string' && msg.toLowerCase().includes('employee')) {
                msg = t('checkoutModal.employeeAuthRequired', 'Terminal card transactions must be started by an authenticated employee account (Cashier). Please log in with your Cashier code.');
            }
            setCardErrorMessage(msg);
            toast.error(msg);
        }
    };

    const handleResetCardAttempt = () => {
        setCardAttemptId(null);
        setCardBridgeOffline(false);
        setCardErrorMessage(null);
        setCardVerificationMessage('');
    };

    // -------------------------------------------------------------
    // MOBILE MONEY (MOMO) STATE
    // -------------------------------------------------------------
    const momoProviderOptions = useMemo(
        () => MOBILE_MONEY_PROVIDERS.map((provider) => {
            const config = getMobileMoneyProviderConfig(merchantConfigs, provider);
            return {
                provider,
                config,
                status: isLoadingMerchantConfigs
                    ? 'loading'
                    : isMerchantConfigsError
                    ? 'unavailable'
                    : getMobileMoneyProviderStatus(config)
            };
        }),
        [merchantConfigs, isLoadingMerchantConfigs, isMerchantConfigsError]
    );
    const availableMomoProviders = useMemo(
        () => momoProviderOptions
            .filter((option) => option.status === 'active')
            .map((option) => option.provider),
        [momoProviderOptions]
    );
    const [selectedMomoProvider, setSelectedMomoProvider] = useState('');
    const [customerPhone, setCustomerPhone] = useState(customer?.phone || '');
    const [momoActive, setMomoActive] = useState(false);
    const [momoCountdown, setMomoCountdown] = useState(120);
    const [momoErrorMessage, setMomoErrorMessage] = useState(null);
    const momoIntervalRef = useRef(null);
    const selectedMomoConfig = getMobileMoneyProviderConfig(merchantConfigs, selectedMomoProvider);

    useEffect(() => {
        if (selectedMomoProvider && !availableMomoProviders.includes(selectedMomoProvider)) {
            setSelectedMomoProvider('');
        }
    }, [availableMomoProviders, selectedMomoProvider]);

    useEffect(() => {
        if (customer?.phone && !customerPhone) {
            setCustomerPhone(customer.phone);
        }
    }, [customer, customerPhone]);

    // MoMo Countdown & Order Polling
    useEffect(() => {
        if (!momoActive || !orderId || hasSplitPlan || !splitStatusReady || isLoadingSplitOrder || splitOrderLoadError) return;

        const countdownInterval = setInterval(() => {
            setMomoCountdown((prev) => {
                if (prev <= 1) {
                    clearInterval(countdownInterval);
                    setMomoActive(false);
                    setMomoErrorMessage(t('checkoutModal.momoTimeout', 'Payment prompt timed out. Please retry.'));
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

        // Poll order to check if payment_status changed to 'Success'
        const pollOrder = async () => {
            try {
                const res = await posService.getOrderById(orderId);
                const orderData = res?.data || res;
                const orderPaymentStatus = normalizeTerminalStatus(orderData?.payment_status || orderData?.paymentStatus);
                if (isTerminalSuccessStatus(orderPaymentStatus)) {
                    clearInterval(countdownInterval);
                    if (momoIntervalRef.current) clearInterval(momoIntervalRef.current);
                    setMomoActive(false);
                    toast.success(t('checkoutModal.momoSuccess', 'Mobile money payment confirmed!'));
                    if (onPaymentSuccess) {
                        onPaymentSuccess({
                            paymentMethod: selectedMomoProvider,
                            customerPhone: customerPhone,
                            provider: selectedMomoProvider
                        });
                    }
                }
            } catch (err) {
                // Ignore transient polling errors
            }
        };

        momoIntervalRef.current = setInterval(pollOrder, 2500);

        return () => {
            clearInterval(countdownInterval);
            if (momoIntervalRef.current) clearInterval(momoIntervalRef.current);
        };
    }, [momoActive, orderId, onPaymentSuccess, selectedMomoProvider, customerPhone, t, hasSplitPlan, splitStatusReady, isLoadingSplitOrder, splitOrderLoadError]);

    const handleStartMobileMoney = async () => {
        if (isApplyingDiscount) {
            toast.error(t('checkoutModal.discountInProgress', 'Wait for the discount update to finish before starting payment.'));
            return;
        }
        if (hasSplitPlan || !splitStatusReady || isLoadingSplitOrder || splitOrderLoadError) {
            toast.error(t('checkoutModal.fullPaymentBlockedBySplit', 'A split settlement is active. Complete its outstanding shares first.'));
            return;
        }
        if (!orderId) {
            toast.error(t('checkoutModal.orderRequired', 'Order ID is missing'));
            return;
        }
        if (!customerPhone.trim()) {
            toast.error(t('checkoutModal.phoneRequired', 'Please enter customer phone number'));
            return;
        }

        const activeMomo = getMobileMoneyProviderConfig(merchantConfigs, selectedMomoProvider);
        const merchantAccountId = getMobileMoneyAccountId(activeMomo);
        if (getMobileMoneyProviderStatus(activeMomo) !== 'active' || !merchantAccountId) {
            toast.error(t('checkoutModal.momoProviderUnavailable', 'Select a configured and enabled Mobile Money provider'));
            return;
        }
        const merchantReference = `momo-order-${orderId}-${Date.now()}`;

        setMomoErrorMessage(null);

        try {
            const payload = {
                provider: selectedMomoProvider,
                merchant_account_id: merchantAccountId,
                order_id: Number(orderId),
                customer_phone: customerPhone.trim(),
                merchant_reference: merchantReference
            };

            await startMobileMoneyMutation.mutateAsync(payload);
            setMomoCountdown(120);
            setMomoActive(true);
            toast.info(t('checkoutModal.momoPromptSent', 'Payment prompt sent to customer mobile device.'));
        } catch (err) {
            const msg = err?.response?.data?.message || err?.message || t('checkoutModal.momoError', 'Failed to initiate mobile money request');
            setMomoErrorMessage(msg);
            toast.error(msg);
        }
    };

    // -------------------------------------------------------------
    // CASH PAYMENT STATE
    // -------------------------------------------------------------
    const normalizedOrderTotal = roundCurrencyAmount(
        Math.max(0, Number(orderTotal) || 0),
        currency
    );
    const [tenderedAmount, setTenderedAmount] = useState(normalizedOrderTotal);
    const [isProcessingCash, setIsProcessingCash] = useState(false);
    const [cashMode, setCashMode] = useState('single');
    const [splitMode, setSplitMode] = useState('equal');
    const [splitPayments, setSplitPayments] = useState([
        { payer: '', payment_method: 'Cash', amount: '', allocations: {} },
        { payer: '', payment_method: 'Cash', amount: '', allocations: {} }
    ]);
    const splitIdempotencyKeyRef = useRef(null);
    const [splitOrderTotal, setSplitOrderTotal] = useState(null);
    const [splitOrder, setSplitOrder] = useState(null);
    const [splitSettlement, setSplitSettlement] = useState(null);
    const [isCreatingSplitPlan, setIsCreatingSplitPlan] = useState(false);
    const [confirmingPayerIndex, setConfirmingPayerIndex] = useState(null);
    const completedSplitOrderRef = useRef(null);
    const [isCreatingStripeLink, setIsCreatingStripeLink] = useState(false);
    const stripeIdempotencyKeyRef = useRef(null);
    const [stripeErrorMessage, setStripeErrorMessage] = useState('');
    const [discountMode, setDiscountMode] = useState('coupon');
    const [couponCode, setCouponCode] = useState('');
    const [manualDiscount, setManualDiscount] = useState('');
    const [manualDiscountReason, setManualDiscountReason] = useState('');
    const [discountError, setDiscountError] = useState('');
    const [isApplyingDiscount, setIsApplyingDiscount] = useState(false);
    const getSplitTenderLabel = useCallback((method) => ({
        Cash: t('checkoutModal.tenderCash', 'Cash'),
        Stripe: t('checkoutModal.tenderStripe', 'Stripe'),
        Bank_Card: t('checkoutModal.tenderCard', 'Bank card'),
        Mobile_Money: t('checkoutModal.tenderMobileMoney', 'Mobile Money')
    }[method] || method), [t]);
    const getSplitStatusLabel = useCallback((status) => {
        const normalizedStatus = String(status || '').toLowerCase();
        if (normalizedStatus === 'paid' || normalizedStatus === 'success') return t('checkoutModal.statusPaid', 'Paid');
        if (normalizedStatus === 'pending') return t('checkoutModal.statusPending', 'Pending');
        if (normalizedStatus === 'failed') return t('checkoutModal.statusFailed', 'Failed');
        return status || '';
    }, [t]);

    useEffect(() => {
        if (normalizedOrderTotal) {
            setTenderedAmount(normalizedOrderTotal);
        }
    }, [normalizedOrderTotal]);

    useEffect(() => {
        splitIdempotencyKeyRef.current = null;
        stripeIdempotencyKeyRef.current = null;
        completedSplitOrderRef.current = null;
        setSelectedTab('stripe');
        setCashMode('single');
        setSplitMode('equal');
        setSplitPayments([
            { payer: '', payment_method: 'Cash', amount: '', allocations: {} },
            { payer: '', payment_method: 'Cash', amount: '', allocations: {} }
        ]);
        setSplitOrderTotal(null);
        setSplitOrder(null);
        setSplitSettlement(null);
        setDiscountMode('coupon');
        setCouponCode('');
        setManualDiscount('');
        setManualDiscountReason('');
        setDiscountError('');
        setHasSplitPlan(false);
        setSplitStatusReady(false);
        setSplitOrderLoadError('');
    }, [orderId]);

    const loadSplitOrderData = useCallback(async ({ planExpected = false } = {}) => {
        const requestId = splitStatusRequestRef.current + 1;
        splitStatusRequestRef.current = requestId;
        const isCurrentRequest = () => splitStatusRequestRef.current === requestId;
        setIsLoadingSplitOrder(true);
        setSplitOrderLoadError('');
        try {
            const orderResponse = await posService.getOrderById(orderId);
            if (!isCurrentRequest()) return null;
            const orderData = getResponseData(orderResponse);
            const savedOrder = orderData?.order || orderData;
            const total = Number(savedOrder?.Total ?? savedOrder?.total);
            if (!Number.isFinite(total) || total <= 0) {
                throw new Error(t(
                    'checkoutModal.splitOrderTotalUnavailable',
                    'The saved order does not have a valid positive total.'
                ));
            }

            setSplitOrder(savedOrder);
            setSplitOrderTotal(total);
            onOrderTotalsUpdated?.({
                subtotal: savedOrder?.SubTotal ?? savedOrder?.subtotal,
                tax: savedOrder?.Tax ?? savedOrder?.tax,
                discount: savedOrder?.Discount ?? savedOrder?.discount ?? 0,
                total,
                discounts: savedOrder?.discounts,
                applied_discount: savedOrder?.applied_discount,
                source: 'server-refresh'
            });

            let settlementResponse;
            try {
                settlementResponse = await posService.getSplitSettlement(orderId);
            } catch (error) {
                if (!isCurrentRequest()) return null;
                if (error?.status === 404 && !planExpected) {
                    setSplitSettlement(null);
                    setHasSplitPlan(false);
                    setSplitStatusReady(true);
                    return null;
                }
                throw error;
            }
            if (!isCurrentRequest()) return null;

            if (settlementResponse?.success === false) {
                throw new Error(settlementResponse.message || t(
                    'checkoutModal.splitStatusError',
                    'Unable to load split settlement status.'
                ));
            }

            const settlement = getResponseData(settlementResponse);
            if (!hasSplitSettlement(settlement)) {
                if (planExpected) {
                    throw new Error(t(
                        'checkoutModal.splitStatusError',
                        'Unable to load split settlement status.'
                    ));
                }
                setSplitSettlement(null);
                setHasSplitPlan(false);
                setSplitStatusReady(true);
                return null;
            }

            setSplitSettlement(settlement);
            setHasSplitPlan(true);
            setSplitStatusReady(true);
            setSelectedTab('cash');
            setCashMode('split');
            const savedKey = settlement.split_payment_key || settlement.splitPaymentKey;
            if (savedKey) splitIdempotencyKeyRef.current = savedKey;
            return settlement;
        } catch (error) {
            if (!isCurrentRequest()) return null;
            setSplitStatusReady(false);
            setSplitOrderLoadError(getErrorMessage(
                error,
                t('checkoutModal.splitOrderLoadError', 'Unable to load saved order and settlement. Try again.')
            ));
            throw error;
        } finally {
            if (isCurrentRequest()) setIsLoadingSplitOrder(false);
        }
    }, [onOrderTotalsUpdated, orderId, t]);

    useEffect(() => {
        if (!isOpen) {
            setSplitStatusReady(false);
            return;
        }
        if (!orderId) return;
        loadSplitOrderData().catch(() => {});
        return () => {
            splitStatusRequestRef.current += 1;
        };
    }, [isOpen, orderId, loadSplitOrderData]);

    const displayedOrderTotal = selectedTab === 'cash' && cashMode === 'split'
        ? splitOrderTotal
        : normalizedOrderTotal;
    const splitValidationError = validateSplitSettlement({
        mode: splitMode,
        payers: splitPayments,
        orderTotal: splitOrderTotal,
        orderItems: splitOrder?.items
    });
    const splitSharesTotal = splitPayments.reduce(
        (total, payment) => total + (Number(payment.amount) || 0),
        0
    );
    const splitDifference = splitOrderTotal === null ? 0 : splitOrderTotal - splitSharesTotal;
    const changeDue = Math.max(0, (Number(tenderedAmount) || 0) - normalizedOrderTotal);
    const rawDiscountTotal = Number(splitOrder?.Discount ?? splitOrder?.discount ?? 0);
    const discountTotal = Number.isFinite(rawDiscountTotal) ? rawDiscountTotal : 0;
    const hasPaymentInProgress = Boolean(
        cardAttemptId
        || momoActive
        || isCreatingStripeLink
        || isProcessingCash
        || isCreatingSplitPlan
        || startTerminalMutation.isPending
        || startMobileMoneyMutation.isPending
    );
    const orderDiscounts = Array.isArray(splitOrder?.discounts)
        ? splitOrder.discounts
        : (splitOrder?.applied_discount ? [splitOrder.applied_discount] : []);
    const discountControlsDisabled = isApplyingDiscount
        || !orderId
        || !splitOrder
        || hasSplitPlan
        || hasPaymentInProgress
        || !splitStatusReady
        || isLoadingSplitOrder
        || Boolean(splitOrderLoadError);

    const handleApplyDiscount = async (event) => {
        event.preventDefault();
        setDiscountError('');

        if (hasSplitPlan || hasPaymentInProgress || !splitStatusReady || isLoadingSplitOrder || splitOrderLoadError) {
            setDiscountError(t(
                hasSplitPlan
                    ? 'checkoutModal.discountBlockedBySplit'
                    : 'checkoutModal.discountBlockedByPayment',
                hasSplitPlan
                    ? 'A discount cannot be applied after a split settlement has been created.'
                    : 'Finish or cancel the active payment before applying a discount.'
            ));
            return;
        }

        let payload;
        if (discountMode === 'coupon') {
            const normalizedCode = couponCode.trim();
            if (!normalizedCode) {
                setDiscountError(t('checkoutModal.couponRequired', 'Enter a coupon code.'));
                return;
            }
            payload = { coupon_code: normalizedCode };
        } else {
            const amount = Number(manualDiscount);
            if (!Number.isFinite(amount) || amount <= 0) {
                setDiscountError(t('checkoutModal.manualDiscountInvalid', 'Enter a discount amount greater than zero.'));
                return;
            }
            if (!manualDiscountReason.trim()) {
                setDiscountError(t('checkoutModal.manualDiscountReasonRequired', 'Enter a reason for the manual discount.'));
                return;
            }
            payload = {
                manual_discount: amount,
                reason: manualDiscountReason.trim()
            };
        }

        setIsApplyingDiscount(true);
        try {
            const response = await posService.applyPosOrderDiscount(orderId, payload);
            if (response?.success === false) {
                throw new Error(response.message || t('checkoutModal.discountApplyError', 'Unable to apply this discount.'));
            }

            const result = getResponseData(response);
            const total = Number(result?.total ?? result?.Total);
            if (!Number.isFinite(total) || total < 0) {
                throw new Error(t(
                    'checkoutModal.discountResponseInvalid',
                    'The server did not return a valid updated order total.'
                ));
            }

            const appliedDiscount = result?.applied_discount;
            const discounts = Array.isArray(result?.discounts)
                ? result.discounts
                : [
                    ...(Array.isArray(splitOrder?.discounts) ? splitOrder.discounts : []),
                    ...(appliedDiscount ? [appliedDiscount] : [])
                ];
            const updatedOrder = {
                ...splitOrder,
                SubTotal: result?.subtotal ?? result?.SubTotal ?? splitOrder?.SubTotal ?? splitOrder?.subtotal,
                Tax: result?.tax ?? result?.Tax ?? splitOrder?.Tax ?? splitOrder?.tax,
                Discount: result?.discount ?? result?.Discount ?? splitOrder?.Discount ?? splitOrder?.discount ?? 0,
                Total: total,
                discounts,
                applied_discount: appliedDiscount ?? splitOrder?.applied_discount
            };

            setSplitOrder(updatedOrder);
            setSplitOrderTotal(total);
            onOrderTotalsUpdated?.({
                subtotal: updatedOrder.SubTotal,
                tax: updatedOrder.Tax,
                discount: updatedOrder.Discount,
                total,
                discounts,
                applied_discount: updatedOrder.applied_discount,
                source: 'discount-applied'
            });
            setCouponCode('');
            setManualDiscount('');
            setManualDiscountReason('');
            toast.success(t('checkoutModal.discountApplied', 'Discount applied. The server updated the order total.'));
        } catch (error) {
            const message = getErrorMessage(
                error,
                t('checkoutModal.discountApplyError', 'Unable to apply this discount.')
            );
            if (!error?.status) {
                try {
                    await loadSplitOrderData();
                    setDiscountError(t(
                        'checkoutModal.discountOutcomeUnknown',
                        'The response could not be confirmed. Order totals were refreshed; check applied discounts before retrying.'
                    ));
                } catch (refreshError) {
                    setDiscountError(`${message} ${getErrorMessage(
                        refreshError,
                        t('checkoutModal.splitOrderLoadError', 'Unable to refresh the saved order.')
                    )}`);
                }
            } else {
                setDiscountError(message);
            }
        } finally {
            setIsApplyingDiscount(false);
        }
    };

    const updateSplitPayments = (updater) => {
        if (!hasSplitPlan) splitIdempotencyKeyRef.current = null;
        setSplitPayments(updater);
    };

    const handleProcessSplitPayment = async () => {
        if (isApplyingDiscount) {
            toast.error(t('checkoutModal.discountInProgress', 'Wait for the discount update to finish before starting payment.'));
            return;
        }
        if (!orderId) {
            toast.error(t('checkoutModal.orderRequired', 'Order ID is missing'));
            return;
        }
        if (hasSplitPlan) {
            toast.error(t(
                'checkoutModal.splitPlanLocked',
                'A split plan already exists. Confirm its outstanding shares instead of creating another plan.'
            ));
            return;
        }
        if (!splitStatusReady || isLoadingSplitOrder || splitOrderLoadError) {
            toast.error(t('checkoutModal.splitOrderLoadError', 'Unable to load the saved order total. Try again.'));
            return;
        }
        if (hasPaymentInProgress) {
            toast.error(t(
                'checkoutModal.splitActivePaymentBlock',
                'Finish or cancel the active full-order payment before creating a split plan.'
            ));
            return;
        }
        if (splitOrderTotal === null) {
            toast.error(t('checkoutModal.splitOrderLoadError', 'Unable to load the saved order total. Try again.'));
            return;
        }
        if (splitValidationError) {
            toast.error(t(
                `checkoutModal.splitValidation.${splitValidationError}`,
                'Review the payer details and split allocation before continuing.'
            ));
            return;
        }

        if (!splitIdempotencyKeyRef.current) {
            splitIdempotencyKeyRef.current = `pos-order-${orderId}-split-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
        }

        const request = buildSplitSettlementPayload({
            mode: splitMode,
            payers: splitPayments,
            idempotencyKey: splitIdempotencyKeyRef.current
        });

        let planCreated = false;
        setIsCreatingSplitPlan(true);
        try {
            const response = await posService.createSplitSettlement(orderId, request);
            if (
                response?.success === false
                || !Number.isInteger(response?.httpStatus)
                || response.httpStatus < 200
                || response.httpStatus >= 300
            ) {
                throw new Error(response?.message || t('checkoutModal.splitError', 'Failed to create split settlement.'));
            }
            planCreated = true;
            setHasSplitPlan(true);
            const responseData = getResponseData(response);
            if (Array.isArray(responseData?.payments)) setSplitSettlement(responseData);
            await loadSplitOrderData({ planExpected: true });
            toast.success(t('checkoutModal.splitPlanCreated', 'Split settlement plan created. Confirm each cash share as it is received.'));
        } catch (err) {
            try {
                await loadSplitOrderData({ planExpected: planCreated });
            } catch {
                // The status check error blocks full-order payment until it can be refreshed.
            }
            toast.error(getErrorMessage(err, t('checkoutModal.splitError', 'Failed to create split settlement.')));
        } finally {
            setIsCreatingSplitPlan(false);
        }
    };

    const handleConfirmCashShare = async (payerIndex) => {
        if (!orderId || !hasSplitPlan || confirmingPayerIndex !== null) return;
        setConfirmingPayerIndex(payerIndex);
        try {
            const response = await posService.confirmCashSplitShare(orderId, payerIndex);
            if (
                response?.success === false
                || !Number.isInteger(response?.httpStatus)
                || response.httpStatus < 200
                || response.httpStatus >= 300
            ) {
                throw new Error(response?.message || t('checkoutModal.splitConfirmError', 'Unable to confirm this cash share.'));
            }
            await loadSplitOrderData({ planExpected: true });
        } catch (error) {
            toast.error(getErrorMessage(error, t('checkoutModal.splitConfirmError', 'Unable to confirm this cash share.')));
            try {
                await loadSplitOrderData({ planExpected: true });
            } catch {
                // The status error is shown in the settlement panel for a retry.
            }
        } finally {
            setConfirmingPayerIndex(null);
        }
    };

    const handlePrintSplitShareReceipt = (payment) => {
        const receiptReference = payment.receipt_reference || payment.receipt_ref || '';
        const receiptWindow = window.open('', '_blank', 'width=420,height=640');
        if (!receiptWindow) {
            toast.error(t('checkoutModal.receiptPopupBlocked', 'Allow pop-ups to print this payer receipt.'));
            return;
        }

        const receiptFields = [
            [t('orderNumber', 'Order #'), orderId],
            [t('checkoutModal.payer', 'Payer'), payment.payer],
            [t('checkoutModal.paymentTender', 'Tender'), getSplitTenderLabel(payment.payment_method)],
            [t('checkoutModal.orderTotal', 'Amount'), formatCurrency(payment.amount, currency)],
            [t('checkoutModal.receiptReference', 'Receipt'), receiptReference],
            [t('checkoutModal.settlementStatus', 'Status'), getSplitStatusLabel(payment.payment_status)]
        ].map(([label, value]) => (
            `<p><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></p>`
        )).join('');

        receiptWindow.document.write(
            `<!doctype html><html><head><title>${escapeHtml(t('checkoutModal.splitShareReceipt', 'Payer receipt'))}</title>` +
            '<meta charset="utf-8"><style>body{font:14px Arial,sans-serif;margin:28px;color:#111}h1{font-size:20px;text-align:center}p{display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid #ddd;padding:8px 0}strong{text-align:right}</style>' +
            `</head><body><h1>${escapeHtml(t('checkoutModal.splitShareReceipt', 'Payer receipt'))}</h1>${receiptFields}</body></html>`
        );
        receiptWindow.document.close();
        receiptWindow.focus();
        receiptWindow.print();
    };

    useEffect(() => {
        if (!isOpen || !hasSplitPlan || !isSplitSettlementPaid(splitSettlement)) return;
        const settlementKey = `${orderId}:${splitSettlement.split_payment_key || splitSettlement.splitPaymentKey || ''}`;
        if (completedSplitOrderRef.current === settlementKey) return;
        completedSplitOrderRef.current = settlementKey;
        toast.success(t('checkoutModal.splitSettlementPaid', 'All split shares are paid.'));
        onPaymentSuccess?.({
            paymentMethod: t('checkoutModal.splitPaymentMethod', 'Split payment'),
            orderTotal: splitSettlement.total ?? splitOrderTotal,
            splitPayments: splitSettlement.payments.map(payment => ({
                ...payment,
                payment_method_label: getSplitTenderLabel(payment.payment_method),
                payment_status_label: getSplitStatusLabel(payment.payment_status)
            }))
        });
    }, [getSplitStatusLabel, getSplitTenderLabel, hasSplitPlan, isOpen, onPaymentSuccess, orderId, splitOrderTotal, splitSettlement, t]);

    const handleStartStripeCheckout = async () => {
        if (isApplyingDiscount) {
            toast.error(t('checkoutModal.discountInProgress', 'Wait for the discount update to finish before starting payment.'));
            return;
        }
        if (hasSplitPlan || !splitStatusReady || isLoadingSplitOrder || splitOrderLoadError) {
            toast.error(t('checkoutModal.fullPaymentBlockedBySplit', 'A split settlement is active. Complete its outstanding shares first.'));
            return;
        }
        if (!orderId) {
            toast.error(t('checkoutModal.orderRequired', 'Save the order before starting Stripe Checkout'));
            return;
        }
        if (!Number.isFinite(normalizedOrderTotal) || normalizedOrderTotal <= 0) {
            toast.error(t('checkoutModal.invalidStripeAmount', 'The order total must be a positive amount'));
            return;
        }
        if (String(currency).toUpperCase() === 'XOF' && !Number.isInteger(normalizedOrderTotal)) {
            toast.error(t('checkoutModal.invalidStripeAmount', 'The order total must be a positive integer XOF amount'));
            return;
        }

        setIsCreatingStripeLink(true);
        setStripeErrorMessage('');
        try {
            if (!stripeIdempotencyKeyRef.current) {
                stripeIdempotencyKeyRef.current = `pos-order-${orderId}-stripe-${Date.now()}`;
            }
            const response = await posService.createStripePaymentLink(
                orderId,
                stripeIdempotencyKeyRef.current
            );
            const paymentUrl = getStripeCheckoutUrl(response);
            if (!paymentUrl) {
                throw new Error(t('checkoutModal.stripeCheckoutError', 'Stripe Checkout URL was not returned'));
            }
            rememberStripeOrderId(orderId);
            window.location.assign(paymentUrl);
        } catch (err) {
            const message = isStripeMinimumAmountError(err)
                ? t(
                    'checkoutModal.stripeMinimumAmount',
                    'Stripe cannot process this order because its total is below the minimum charge. Use cash or mobile money, or correct item prices if the total is wrong.'
                )
                : err?.response?.data?.message
                    || err?.message
                    || t('checkoutModal.stripeError', 'Failed to start Stripe Checkout');
            setStripeErrorMessage(message);
            toast.error(message);
        } finally {
            setIsCreatingStripeLink(false);
        }
    };

    const handleProcessCashPayment = async () => {
        if (isApplyingDiscount) {
            toast.error(t('checkoutModal.discountInProgress', 'Wait for the discount update to finish before starting payment.'));
            return;
        }
        if (hasSplitPlan || !splitStatusReady || isLoadingSplitOrder || splitOrderLoadError) {
            toast.error(t('checkoutModal.fullPaymentBlockedBySplit', 'A split settlement is active. Complete its outstanding shares first.'));
            return;
        }
        if (Number(tenderedAmount) < normalizedOrderTotal) {
            toast.error(t('checkoutModal.insufficientCash', 'Tendered amount is less than order total'));
            return;
        }

        if (!orderId) {
            toast.error(t('checkoutModal.orderRequired', 'Order ID is missing'));
            return;
        }

        const cashOptionId = findPaymentOptionId(paymentOptions, 'cash');
        if (cashOptionId === null) {
            toast.error(t(
                'checkoutModal.cashOptionUnavailable',
                'Cash payment is not configured for this restaurant.'
            ));
            return;
        }

        setIsProcessingCash(true);
        try {
            const paymentData = {
                Payment_Options_id: cashOptionId,
                payment_method: 'Cash',
                paymentStatus: 'Success',
                Order_id: orderId
            };

            const response = await posService.createPayment(paymentData);
            if (response?.success !== true) {
                throw new Error(response?.message || t(
                    'checkoutModal.cashError',
                    'Failed to process cash payment'
                ));
            }

            toast.success(t('checkoutModal.cashSuccess', 'Cash payment recorded successfully!'));
            onPaymentSuccess?.({
                paymentMethod: 'Cash',
                tenderedAmount: Number(tenderedAmount),
                changeDue,
                orderTotal: normalizedOrderTotal
            });
        } catch (err) {
            toast.error(err?.response?.data?.message || err?.message || t('checkoutModal.cashError', 'Failed to record cash payment'));
        } finally {
            setIsProcessingCash(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 font-poppins animate-in fade-in">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-xl overflow-hidden border border-gray-100 flex flex-col max-h-[92vh]">
                {/* Header */}
                <div className="p-5 md:p-6 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-purple-50/60 to-rose-50/40">
                    <div>
                        <div className="flex items-center gap-2">
                            <h2 className="text-xl font-bold text-gray-900 font-poppins">
                                {t('checkoutModal.title', 'Complete Payment')}
                            </h2>
                            <span className="text-xs bg-purple-100 text-purple-800 font-bold px-2 py-0.5 rounded-full">
                                #{orderId}
                            </span>
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5">
                            {tableName ? `${tableName} • ` : ''}{customer?.Name || 'Walk-in Guest'}
                        </p>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="text-right">
                            <span className="text-[11px] uppercase tracking-wider text-gray-400 font-medium block">
                                {t('checkoutModal.amountDue', 'Amount Due')}
                            </span>
                            <span className="text-lg md:text-xl font-extrabold text-gray-900 font-poppins">
                                {displayedOrderTotal === null
                                    ? t('checkoutModal.orderTotalUnavailable', 'Unavailable')
                                    : formatCurrency(displayedOrderTotal, currency)}
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={onClose}
                            className="text-gray-400 hover:text-gray-700 p-1.5 rounded-full hover:bg-gray-100 transition-colors ml-1 cursor-pointer"
                        >
                            <IoMdClose size={22} />
                        </button>
                    </div>
                </div>

                {(isLoadingSplitOrder || splitOrderLoadError) && (
                    <div className={`flex items-center justify-between gap-3 px-5 py-3 text-sm ${
                        splitOrderLoadError ? 'bg-red-50 text-red-800' : 'bg-amber-50 text-amber-900'
                    }`} role={splitOrderLoadError ? 'alert' : 'status'}>
                        <span>
                            {splitOrderLoadError
                                || t('checkoutModal.checkingSplitPlan', 'Checking for an existing split settlement...')}
                        </span>
                        {splitOrderLoadError && (
                            <button
                                type="button"
                                onClick={() => loadSplitOrderData({ planExpected: hasSplitPlan }).catch(() => {})}
                                className="shrink-0 font-semibold underline"
                            >
                                {t('checkoutModal.retryOrderTotal', 'Refresh status')}
                            </button>
                        )}
                    </div>
                )}

                {hasSplitPlan && (
                    <div className="mx-5 mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950" role="status">
                        <p className="font-semibold">
                            {t('checkoutModal.activeSplitPaymentTitle', 'This order already has an active split payment.')}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed">
                            {t(
                                'checkoutModal.activeSplitPaymentInstructions',
                                'Stripe, card, mobile money, and single cash payment are unavailable while the split is active. Select Cash > Split payment below to review shares. Confirm a cash share only after receiving the cash. The current split API cannot complete non-cash shares.'
                            )}
                        </p>
                        <button
                            type="button"
                            onClick={() => splitSettlementSectionRef.current?.scrollIntoView({
                                behavior: 'smooth',
                                block: 'start'
                            })}
                            className="mt-2 text-xs font-semibold underline"
                        >
                            {t('checkoutModal.viewSplitShares', 'View cash shares')}
                        </button>
                    </div>
                )}

                <details open className="border-b border-gray-200 bg-white px-5 py-3">
                    <summary className="cursor-pointer list-none text-sm font-semibold text-gray-900">
                        <span className="flex items-center justify-between gap-3">
                            <span>{t('checkoutModal.discountsAndCoupons', 'Discounts and coupons')}</span>
                            <span className="text-xs font-medium text-gray-600">
                                {t('checkoutModal.discountAppliedTotal', 'Applied')}: {formatCurrency(discountTotal, currency)}
                            </span>
                        </span>
                    </summary>
                    <div className="mt-3 space-y-3">
                        {!hasSplitPlan && (
                            <p className="text-xs leading-relaxed text-gray-600">
                                {t(
                                    'checkoutModal.discountCalculationInfo',
                                    'The server validates eligibility and calculates the discount from the saved order subtotal and tax. Item-limited coupons use eligible items; tax allocation and rounding are handled by the server.'
                                )}
                            </p>
                        )}

                        {!hasSplitPlan && (
                        <>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                aria-pressed={discountMode === 'coupon'}
                                onClick={() => {
                                    setDiscountMode('coupon');
                                    setDiscountError('');
                                }}
                                className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                                    discountMode === 'coupon'
                                        ? 'bg-purple-100 text-purple-900'
                                        : 'bg-gray-100 text-gray-700'
                                }`}
                            >
                                {t('checkoutModal.couponCode', 'Coupon code')}
                            </button>
                            <button
                                type="button"
                                aria-pressed={discountMode === 'manual'}
                                onClick={() => {
                                    setDiscountMode('manual');
                                    setDiscountError('');
                                }}
                                className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                                    discountMode === 'manual'
                                        ? 'bg-purple-100 text-purple-900'
                                        : 'bg-gray-100 text-gray-700'
                                }`}
                            >
                                {t('checkoutModal.manualDiscount', 'Manual discount')}
                            </button>
                        </div>

                        <form onSubmit={handleApplyDiscount} className="space-y-2">
                            {discountMode === 'coupon' ? (
                                <label className="block text-xs font-medium text-gray-700">
                                    {t('checkoutModal.couponCode', 'Coupon code')}
                                    <input
                                        type="text"
                                        value={couponCode}
                                        onChange={(event) => setCouponCode(event.target.value)}
                                        autoComplete="off"
                                        className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-normal text-gray-900 focus:border-purple-500 focus:outline-none"
                                    />
                                </label>
                            ) : (
                                <>
                                    <label className="block text-xs font-medium text-gray-700">
                                        {t('checkoutModal.manualDiscountAmount', 'Discount amount')}{currency ? ` (${currency})` : ''}
                                        <input
                                            type="number"
                                            min="0"
                                            step="any"
                                            inputMode="decimal"
                                            value={manualDiscount}
                                            onChange={(event) => setManualDiscount(event.target.value)}
                                            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-normal text-gray-900 focus:border-purple-500 focus:outline-none"
                                        />
                                    </label>
                                    <label className="block text-xs font-medium text-gray-700">
                                        {t('checkoutModal.manualDiscountReason', 'Reason (required)')}
                                        <input
                                            type="text"
                                            value={manualDiscountReason}
                                            onChange={(event) => setManualDiscountReason(event.target.value)}
                                            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-normal text-gray-900 focus:border-purple-500 focus:outline-none"
                                        />
                                    </label>
                                </>
                            )}
                            <button
                                type="submit"
                                disabled={discountControlsDisabled}
                                className="w-full rounded-lg bg-purple-700 px-3 py-2 text-sm font-semibold text-white hover:bg-purple-800 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {isApplyingDiscount
                                    ? t('checkoutModal.applyingDiscount', 'Applying discount...')
                                    : t('checkoutModal.applyDiscount', 'Apply discount')}
                            </button>
                        </form>
                        </>
                        )}

                        {discountError && (
                            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800" role="alert">
                                {discountError}
                            </p>
                        )}
                        {hasSplitPlan && (
                            <p className="text-xs text-amber-800" role="status">
                                {t(
                                    'checkoutModal.discountLockedBySplit',
                                    'Discounts cannot be changed while this split payment is active.'
                                )}
                            </p>
                        )}
                        {hasPaymentInProgress && !hasSplitPlan && (
                            <p className="text-xs text-amber-800" role="status">
                                {t(
                                    'checkoutModal.discountBlockedByPayment',
                                    'Finish or cancel the active payment before applying a discount.'
                                )}
                            </p>
                        )}

                        {splitOrder && (
                            <div className="space-y-1 border-t border-dashed border-gray-200 pt-2 text-xs">
                                <div className="flex justify-between gap-3 text-gray-600">
                                    <span>{t('subtotal', 'Subtotal')}</span>
                                    <span>{formatCurrency(splitOrder.SubTotal ?? splitOrder.subtotal ?? 0, currency)}</span>
                                </div>
                                <div className="flex justify-between gap-3 text-gray-600">
                                    <span>{t('tax', 'Tax')}</span>
                                    <span>{formatCurrency(splitOrder.Tax ?? splitOrder.tax ?? 0, currency)}</span>
                                </div>
                                {discountTotal > 0 && (
                                    <div className="flex justify-between gap-3 text-green-700">
                                        <span>{t('discount', 'Discount')}</span>
                                        <span>-{formatCurrency(discountTotal, currency)}</span>
                                    </div>
                                )}
                                <div className="flex justify-between gap-3 border-t border-dotted border-gray-200 pt-1 font-bold text-gray-900">
                                    <span>{t('checkoutModal.serverCalculatedTotal', 'Server-calculated total')}</span>
                                    <span>{formatCurrency(splitOrder.Total ?? splitOrder.total ?? 0, currency)}</span>
                                </div>
                                {orderDiscounts.map((discount, index) => {
                                    const basisAmount = discount?.basis_amount ?? discount?.basisAmount;
                                    const label = discount?.coupon_code
                                        || discount?.reason
                                        || discount?.type
                                        || t('checkoutModal.appliedDiscount', 'Applied discount');
                                    return (
                                        <div key={`${label}-${index}`} className="flex justify-between gap-3 text-gray-500">
                                            <span className="min-w-0 truncate">
                                                {label}
                                                {basisAmount !== undefined && (
                                                    <span className="block">
                                                        {t('checkoutModal.discountBasis', 'Basis')}: {formatCurrency(basisAmount, currency)}
                                                    </span>
                                                )}
                                            </span>
                                            <span>{formatCurrency(
                                                discount?.amount
                                                    ?? discount?.discount_amount
                                                    ?? discount?.computed_amount
                                                    ?? 0,
                                                currency
                                            )}</span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </details>

                {/* Payment Method Selector Tabs */}
                <div className="grid grid-cols-4 border-b border-gray-200 bg-gray-50/80 p-1 gap-1">
                    <button
                        type="button"
                        disabled={isApplyingDiscount || hasSplitPlan || !splitStatusReady || isLoadingSplitOrder || Boolean(splitOrderLoadError)}
                        onClick={() => setSelectedTab('stripe')}
                        className={`py-3 rounded-2xl text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                            selectedTab === 'stripe'
                                ? 'bg-white text-purple-900 shadow-xs border border-gray-200/80'
                                : 'text-gray-600 hover:text-gray-900 hover:bg-white/50'
                        }`}
                    >
                        <FiCreditCard className="text-base text-indigo-600" />
                        <span>{t('checkoutModal.tabs.stripe', 'Stripe')}</span>
                    </button>
                    <button
                        type="button"
                        disabled={!isEmployee || isApplyingDiscount || hasSplitPlan || !splitStatusReady || isLoadingSplitOrder || Boolean(splitOrderLoadError)}
                        title={!isEmployee ? t(
                            'checkoutModal.cardEmployeeOnly',
                            'Card terminal payments are available to employee accounts only.'
                        ) : undefined}
                        onClick={() => { setSelectedTab('card'); handleResetCardAttempt(); }}
                        className={`py-3 rounded-2xl text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                            selectedTab === 'card'
                                ? 'bg-white text-purple-900 shadow-xs border border-gray-200/80'
                                : 'text-gray-600 hover:text-gray-900 hover:bg-white/50'
                        }`}
                    >
                        <FiCreditCard className="text-base text-purple-700" />
                        <span>{t('checkoutModal.tabs.card', 'Card (Z500C)')}</span>
                    </button>

                    <button
                        type="button"
                        disabled={isApplyingDiscount || hasSplitPlan || !splitStatusReady || isLoadingSplitOrder || Boolean(splitOrderLoadError)}
                        onClick={() => { setSelectedTab('momo'); setMomoActive(false); }}
                        className={`py-3 rounded-2xl text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                            selectedTab === 'momo'
                                ? 'bg-white text-purple-900 shadow-xs border border-gray-200/80'
                                : 'text-gray-600 hover:text-gray-900 hover:bg-white/50'
                        }`}
                    >
                        <FiSmartphone className="text-base text-emerald-600" />
                        <span>{t('checkoutModal.tabs.momo', 'Mobile Money')}</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setSelectedTab('cash')}
                        className={`py-3 rounded-2xl text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                            selectedTab === 'cash'
                                ? 'bg-white text-purple-900 shadow-xs border border-gray-200/80'
                                : 'text-gray-600 hover:text-gray-900 hover:bg-white/50'
                        }`}
                    >
                        <FiDollarSign className="text-base text-amber-600" />
                        <span>{t('checkoutModal.tabs.cash', 'Cash')}</span>
                    </button>
                </div>

                {/* Tab Content Body */}
                <div className="p-6 overflow-y-auto flex-1 font-poppins">
                    {selectedTab === 'stripe' && (
                        <div className="space-y-5">
                            <div className="rounded-2xl border border-indigo-100 bg-indigo-50 p-5">
                                <h3 className="font-bold text-gray-900">{t('checkoutModal.stripeTitle', 'Pay securely with Stripe')}</h3>
                                <p className="mt-2 text-sm text-gray-600">
                                    {t('checkoutModal.stripeDescription', 'You will be redirected to Stripe Checkout. Do not edit or cancel the bill until payment is confirmed.')}
                                </p>
                            </div>
                            {stripeErrorMessage && (
                                <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">
                                    {stripeErrorMessage}
                                </p>
                            )}
                            <div className="flex items-center justify-between rounded-xl border border-gray-200 px-4 py-3">
                                <span className="text-sm text-gray-600">{t('checkoutModal.amountDue', 'Amount Due')}</span>
                                <span className="text-lg font-bold text-gray-900">{formatCurrency(normalizedOrderTotal, currency)}</span>
                            </div>
                            <button
                                type="button"
                                onClick={handleStartStripeCheckout}
                                disabled={isApplyingDiscount || isCreatingStripeLink || hasSplitPlan || !splitStatusReady || isLoadingSplitOrder || Boolean(splitOrderLoadError)}
                                className="w-full rounded-xl bg-indigo-600 px-4 py-3 font-bold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {isCreatingStripeLink
                                    ? t('checkoutModal.creatingStripeLink', 'Opening Stripe Checkout...')
                                    : t('checkoutModal.payWithStripe', 'Pay with Stripe')}
                            </button>
                        </div>
                    )}
                    {/* TAB 1: CARD PAYMENT (Z500C) */}
                    {selectedTab === 'card' && (
                        <div className="space-y-5">
                            {/* Terminal offline banner */}
                            {cardBridgeOffline && (
                                <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-xs text-red-900 flex items-start gap-3">
                                    <FiWifiOff className="text-xl text-red-600 flex-shrink-0 mt-0.5" />
                                    <div className="flex-1">
                                        <p className="font-bold text-red-950">
                                            {t('checkoutModal.terminalOffline', 'Terminal Offline')}
                                        </p>
                                        <p className="mt-0.5 text-red-800 leading-relaxed">
                                            {t('checkoutModal.terminalOfflineDesc', 'The Android Z500C Bridge is not connected to the server. Ensure the terminal is connected to Wi-Fi and the bridge application is running.')}
                                        </p>
                                    </div>
                                </div>
                            )}

                            {/* Card error message */}
                            {cardErrorMessage && (
                                <div className="bg-red-50 border border-red-200 rounded-2xl p-3.5 text-xs text-red-800 flex items-center gap-2.5">
                                    <FiAlertCircle className="text-base text-red-600 flex-shrink-0" />
                                    <span>{cardErrorMessage}</span>
                                </div>
                            )}

                            {/* State: Awaiting card read or bank confirmation */}
                            {cardAttemptId ? (
                                <div className="text-center py-6 px-4 bg-purple-50/40 rounded-2xl border border-purple-100 flex flex-col items-center">
                                    {terminalStatus === 'Pending' ? (
                                        <>
                                            <div className="w-16 h-16 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center mb-4 animate-pulse">
                                                <FiCreditCard className="w-8 h-8" />
                                            </div>
                                            <h4 className="text-base font-bold text-gray-900">
                                                {t('checkoutModal.presentCard', 'Please tap, insert, or swipe card on Z500C')}
                                            </h4>
                                            <p className="text-xs text-gray-600 mt-1 max-w-xs leading-relaxed">
                                                {t('checkoutModal.waitingTerminal', 'Waiting for customer card action on terminal {{serial}}...', { serial: selectedTerminalSerial })}
                                            </p>
                                            <div className="flex items-center gap-2 mt-4 text-xs text-purple-800 font-semibold bg-purple-100/70 px-3.5 py-1.5 rounded-full">
                                                <svg className="animate-spin h-3.5 w-3.5 text-purple-700" viewBox="0 0 24 24">
                                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                                </svg>
                                                <span>{t('checkoutModal.awaitingTerminal', 'Awaiting Terminal Response')}</span>
                                            </div>
                                        </>
                                    ) : terminalStatus === 'AwaitingBankConfirmation' ? (
                                        <>
                                            <div className="w-16 h-16 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center mb-4 animate-spin">
                                                <FiWifi className="w-8 h-8" />
                                            </div>
                                            <h4 className="text-base font-bold text-gray-900">
                                                {t('checkoutModal.cardReadSuccess', 'Card read successful!')}
                                            </h4>
                                            <p className="text-xs text-gray-600 mt-1 max-w-xs leading-relaxed">
                                                {t('checkoutModal.confirmingBank', 'Confirming authorization with acquiring bank network...')}
                                            </p>
                                            <span className="text-xs bg-blue-50 text-blue-700 font-medium px-3 py-1 rounded-full mt-3 border border-blue-200">
                                                AwaitingBankConfirmation
                                            </span>
                                        </>
                                    ) : isTerminalSuccessStatus(terminalStatus) ? (
                                        <>
                                            <div className="w-16 h-16 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mb-4">
                                                <IoIosClock className="w-8 h-8" />
                                            </div>
                                            <h4 className="text-base font-bold text-gray-900">
                                                {t('checkoutModal.awaitingServerPaymentConfirmation', 'Awaiting server payment confirmation')}
                                            </h4>
                                            <p className="text-xs text-gray-600 mt-1">
                                                {cardVerificationMessage || t(
                                                    'checkoutModal.cardPaymentPendingConfirmation',
                                                    'The terminal approved the card, but the server has not confirmed the order payment yet.'
                                                )}
                                            </p>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setCardVerificationMessage('');
                                                    setCardOrderVerificationKey((key) => key + 1);
                                                }}
                                                className="mt-4 px-4 py-2 bg-purple-900 text-white rounded-xl text-xs font-semibold hover:bg-purple-800 transition-colors"
                                            >
                                                {t('checkoutModal.verifyCardPayment', 'Check payment status')}
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            <div className="w-16 h-16 rounded-full bg-red-100 text-red-600 flex items-center justify-center mb-4">
                                                <FiAlertCircle className="w-8 h-8" />
                                            </div>
                                            <h4 className="text-base font-bold text-gray-900">
                                                {terminalStatus}
                                            </h4>
                                            <p className="text-xs text-gray-600 mt-1">
                                                {cardErrorMessage || t('checkoutModal.transactionNotCompleted', 'Transaction could not be completed.')}
                                            </p>
                                            <button
                                                type="button"
                                                onClick={handleResetCardAttempt}
                                                className="mt-4 px-4 py-2 bg-purple-900 text-white rounded-xl text-xs font-semibold hover:bg-purple-800 transition-colors"
                                            >
                                                {t('checkoutModal.retryCard', 'Retry Card Payment')}
                                            </button>
                                        </>
                                    )}

                                    {['Pending', 'AwaitingBankConfirmation'].includes(terminalStatus) && (
                                        <button
                                            type="button"
                                            onClick={handleResetCardAttempt}
                                            className="mt-6 text-xs text-gray-500 hover:text-gray-700 underline cursor-pointer"
                                        >
                                            {t('checkoutModal.cancelAttempt', 'Cancel this attempt and choose another method')}
                                        </button>
                                    )}
                                </div>
                            ) : (
                                <>
                                    {/* Terminal Selector */}
                                    <div>
                                        <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                                            {t('checkoutModal.selectTerminal', 'Select Target Z500C Terminal')}
                                        </label>
                                        {posTerminals.length > 0 ? (
                                            <select
                                                value={selectedTerminalSerial}
                                                onChange={(e) => setSelectedTerminalSerial(e.target.value)}
                                                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-purple-500 font-poppins"
                                            >
                                                {posTerminals.map((term) => (
                                                    <option key={term.MyDevices_id || term.My_devices_id || term._id || term.id || getTerminalSerial(term)} value={getTerminalSerial(term)}>
                                                        {term.Name || term.device_name || 'Counter Terminal'} ({getTerminalSerial(term)})
                                                    </option>
                                                ))}
                                            </select>
                                        ) : (
                                            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900">
                                                {t('checkoutModal.noTerminalsConfigured', 'No Z500C terminals registered. Please register a terminal in Devices & Hardware.')}
                                            </div>
                                        )}
                                    </div>

                                    {/* Acquirer Details info */}
                                    <div className="bg-gray-50 rounded-2xl p-4 text-xs text-gray-600 space-y-1.5">
                                        <div className="flex justify-between">
                                            <span>{t('checkoutModal.acquirer', 'Acquiring Account')}:</span>
                                            <span className="font-semibold text-gray-900">
                                                {activeCardConfig?.display_name || 'Bank Card Acquirer'} ({activeCardConfig?.merchant_account_id || activeCardConfig?.account_id || t('checkoutModal.accountNotConfigured', 'Not configured')})
                                            </span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span>{t('checkoutModal.supportedCards', 'Accepted Cards')}:</span>
                                            <span className="text-gray-800 font-medium">Visa, Mastercard (Contactless & Chip)</span>
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={handleStartCardPayment}
                                        disabled={isApplyingDiscount || startTerminalMutation.isPending || posTerminals.length === 0 || hasSplitPlan || !splitStatusReady || isLoadingSplitOrder || Boolean(splitOrderLoadError)}
                                        style={{
                                            background: 'linear-gradient(90deg, #6A1B9A 0%, #D32F2F 100%)'
                                        }}
                                        className="w-full text-white py-3 rounded-xl font-semibold text-sm shadow-md hover:opacity-95 transition-opacity disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                                    >
                                        {startTerminalMutation.isPending ? (
                                            <>
                                                <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24">
                                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                                </svg>
                                                <span>{t('checkoutModal.initiating', 'Sending amount to Z500C...')}</span>
                                            </>
                                        ) : (
                                            <>
                                                <FiCreditCard className="text-base" />
                                                <span>{t('checkoutModal.startCardButton', 'Send {{amount}} to Terminal', { amount: formatCurrency(normalizedOrderTotal, currency) })}</span>
                                            </>
                                        )}
                                    </button>
                                </>
                            )}
                        </div>
                    )}

                    {/* TAB 2: MOBILE MONEY (MOMO) */}
                    {selectedTab === 'momo' && (
                        <div className="space-y-5">
                            {momoErrorMessage && (
                                <div className="bg-red-50 border border-red-200 rounded-2xl p-3.5 text-xs text-red-800 flex items-center gap-2.5">
                                    <FiAlertCircle className="text-base text-red-600 flex-shrink-0" />
                                    <span>{momoErrorMessage}</span>
                                </div>
                            )}

                            {momoActive ? (
                                <div className="text-center py-6 px-4 bg-emerald-50/50 rounded-2xl border border-emerald-100 flex flex-col items-center">
                                    <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mb-3 animate-pulse">
                                        <FiSmartphone className="w-8 h-8" />
                                    </div>
                                    <h4 className="text-base font-bold text-gray-900">
                                        {t('checkoutModal.momoPromptActive', 'Payment prompt sent to customer!')}
                                    </h4>
                                    <p className="text-xs text-gray-600 mt-1 max-w-sm leading-relaxed">
                                        {t('checkoutModal.momoInstructions', 'Ask the customer to check their mobile phone ({{phone}}) and enter their PIN to authorize the payment.', { phone: customerPhone })}
                                    </p>

                                    <div className="flex items-center gap-2 mt-4 px-4 py-2 bg-emerald-100 text-emerald-900 rounded-full font-bold text-xs">
                                        <IoIosClock className="text-base" />
                                        <span>{t('checkoutModal.expiresIn', 'Expires in')}: {momoCountdown}s</span>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => setMomoActive(false)}
                                        className="mt-6 text-xs text-gray-500 hover:text-gray-700 underline cursor-pointer"
                                    >
                                        {t('checkoutModal.cancelMomo', 'Cancel or send new prompt')}
                                    </button>
                                </div>
                            ) : (
                                <>
                                    {/* MoMo Provider Selection */}
                                    <div>
                                        <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                                            {t('checkoutModal.selectMomoProvider', 'Mobile Money Provider')}
                                        </label>
                                        <div className="grid grid-cols-2 gap-2.5">
                                            {momoProviderOptions.map(({ provider: prov, status }) => {
                                                const isConfigured = status === 'active';
                                                const isSelected = selectedMomoProvider === prov;
                                                const statusLabel = status === 'active'
                                                    ? t('checkoutModal.momoConfigured', 'Configured')
                                                    : status === 'disabled'
                                                    ? t('checkoutModal.momoDisabled', 'Disabled')
                                                    : status === 'loading'
                                                    ? t('checkoutModal.checkingMomoAvailability', 'Checking availability')
                                                    : status === 'unavailable'
                                                    ? t('checkoutModal.momoUnavailable', 'Unavailable')
                                                    : t('checkoutModal.momoNotConfigured', 'Not configured');

                                                return (
                                                    <button
                                                        key={prov}
                                                        type="button"
                                                        onClick={() => setSelectedMomoProvider(prov)}
                                                        disabled={!isConfigured}
                                                        aria-pressed={isSelected}
                                                        className={`p-3 rounded-xl border text-left flex items-center justify-between transition-all ${
                                                            isSelected
                                                                ? 'border-emerald-600 bg-emerald-50/50'
                                                                : 'border-gray-200 hover:border-gray-300'
                                                        } ${isConfigured ? 'cursor-pointer' : 'opacity-55 cursor-not-allowed hover:border-gray-200'}`}
                                                    >
                                                        <div>
                                                            <p className="text-xs font-bold text-gray-900">
                                                                {prov.replace('_', ' ')}
                                                            </p>
                                                            <div className="flex items-center gap-2 mt-1">
                                                                <span className={`text-[10px] font-medium ${isConfigured ? 'text-emerald-700' : 'text-gray-500'}`}>
                                                                    {statusLabel}
                                                                </span>
                                                                {isSelected && (
                                                                    <span className="text-[10px] font-semibold text-emerald-800">
                                                                        {t('checkoutModal.selected', 'Selected')}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                        <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                                                            isSelected ? 'border-emerald-600' : 'border-gray-300'
                                                        }`}>
                                                            {isSelected && <div className="w-2 h-2 rounded-full bg-emerald-600" />}
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        {isLoadingMerchantConfigs && (
                                            <p role="status" className="mt-2 text-xs text-gray-600">
                                                {t('checkoutModal.checkingMomoAvailability', 'Checking Mobile Money availability...')}
                                            </p>
                                        )}
                                        {isMerchantConfigsError && (
                                            <p role="alert" className="mt-2 text-xs text-red-700">
                                                {t('checkoutModal.momoConfigLoadError', 'Unable to verify Mobile Money configuration. Try again before collecting payment.')}
                                            </p>
                                        )}
                                        {!isLoadingMerchantConfigs && !isMerchantConfigsError && availableMomoProviders.length === 0 && (
                                            <p role="status" className="mt-2 text-xs text-amber-800">
                                                {t('checkoutModal.noConfiguredMomoProviders', 'No Mobile Money provider is configured and enabled. Configure a provider before entering payment details.')}
                                            </p>
                                        )}
                                    </div>

                                    {/* Customer Phone Input */}
                                    <div>
                                        <label className="block text-xs font-semibold text-gray-700 mb-1">
                                            {t('checkoutModal.customerPhone', 'Customer Wallet Phone Number')} *
                                        </label>
                                        <input
                                            type="tel"
                                            required
                                            placeholder="e.g. +225 07 00 00 00 00"
                                            value={customerPhone}
                                            onChange={(e) => setCustomerPhone(e.target.value)}
                                            disabled={!selectedMomoConfig || getMobileMoneyProviderStatus(selectedMomoConfig) !== 'active'}
                                            className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-poppins"
                                        />
                                        <p className="text-[11px] text-gray-400 mt-1">
                                            {t('checkoutModal.phoneHint', 'Ensure international or regional country code is included.')}
                                        </p>
                                    </div>

                                    <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3" aria-live="polite">
                                        <p className="text-xs font-semibold text-emerald-900">
                                            {t('checkoutModal.momoRequestSummary', 'Payment request summary')}
                                        </p>
                                        <dl className="mt-2 grid grid-cols-2 gap-y-1 text-xs">
                                            <dt className="text-gray-600">{t('checkoutModal.selectMomoProvider', 'Mobile Money Provider')}</dt>
                                            <dd className="text-right font-semibold text-gray-900">
                                                {selectedMomoProvider
                                                    ? selectedMomoProvider.replace('_', ' ')
                                                    : t('checkoutModal.chooseMomoProvider', 'Choose a configured provider')}
                                            </dd>
                                            <dt className="text-gray-600">{t('checkoutModal.amountDue', 'Amount Due')}</dt>
                                            <dd className="text-right font-semibold text-gray-900">{formatCurrency(normalizedOrderTotal, currency)}</dd>
                                            <dt className="text-gray-600">{t('checkoutModal.customerPhone', 'Customer Wallet Phone Number')}</dt>
                                            <dd className="text-right font-semibold text-gray-900">{customerPhone.trim() || t('checkoutModal.phoneNotEntered', 'Not entered')}</dd>
                                        </dl>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={handleStartMobileMoney}
                                        disabled={isApplyingDiscount || startMobileMoneyMutation.isPending || !customerPhone.trim() || !selectedMomoProvider || !selectedMomoConfig || getMobileMoneyProviderStatus(selectedMomoConfig) !== 'active' || hasSplitPlan || !splitStatusReady || isLoadingSplitOrder || Boolean(splitOrderLoadError)}
                                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl font-semibold text-sm shadow-md transition-colors disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                                    >
                                        {startMobileMoneyMutation.isPending ? (
                                            <>
                                                <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24">
                                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                                </svg>
                                                <span>{t('checkoutModal.sendingPrompt', 'Sending prompt to wallet...')}</span>
                                            </>
                                        ) : (
                                            <>
                                                <FiSmartphone className="text-base" />
                                                <span>{t('checkoutModal.sendMomoButton', 'Send {{amount}} Prompt', { amount: formatCurrency(normalizedOrderTotal, currency) })}</span>
                                            </>
                                        )}
                                    </button>
                                </>
                            )}
                        </div>
                    )}

                    {/* TAB 3: CASH PAYMENT */}
                    {selectedTab === 'cash' && (
                        <div className="space-y-5">
                            <div className="grid grid-cols-2 rounded-xl bg-gray-100 p-1">
                                <button
                                    type="button"
                                    aria-pressed={cashMode === 'single'}
                                    disabled={hasSplitPlan || !splitStatusReady || isLoadingSplitOrder || Boolean(splitOrderLoadError)}
                                    onClick={() => setCashMode('single')}
                                    className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                                        cashMode === 'single' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
                                    }`}
                                >
                                    {t('checkoutModal.singleCash', 'Single payment')}
                                </button>
                                <button
                                    type="button"
                                    aria-pressed={cashMode === 'split'}
                                    onClick={() => setCashMode('split')}
                                    className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                                        cashMode === 'split' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
                                    }`}
                                >
                                    {t('checkoutModal.splitCash', 'Split payment')}
                                </button>
                            </div>

                            {cashMode === 'split' ? (
                                <div className="space-y-4">
                                    <p className="text-sm text-gray-600">
                                        {t('checkoutModal.splitDescription', 'Choose an equal, custom-amount, or item allocation. Payment shares remain pending until confirmed.')}
                                    </p>
                                    {isLoadingSplitOrder && (
                                        <p className="text-sm text-gray-600" role="status">
                                            {t('checkoutModal.loadingOrderTotal', 'Loading saved order and settlement...')}
                                        </p>
                                    )}
                                    {splitOrderLoadError && (
                                        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">
                                            <span>{splitOrderLoadError}</span>
                                            <button
                                                type="button"
                                                onClick={() => loadSplitOrderData({ planExpected: hasSplitPlan }).catch(() => {})}
                                                className="shrink-0 font-semibold underline"
                                            >
                                                {t('checkoutModal.retryOrderTotal', 'Refresh status')}
                                            </button>
                                        </div>
                                    )}
                                    {hasSplitPlan ? (
                                        <div ref={splitSettlementSectionRef} className="space-y-3">
                                            <div className="flex items-center justify-between rounded-xl border border-amber-100 bg-amber-50 p-3">
                                                <div>
                                                    <p className="text-sm font-semibold text-gray-900">
                                                        {t('checkoutModal.settlementStatus', 'Settlement status')}: {getSplitStatusLabel(splitSettlement?.payment_status)}
                                                    </p>
                                                    <p className="text-xs text-gray-600">
                                                        {t('checkoutModal.paidAmount', 'Paid')}: {formatCurrency(splitSettlement?.paid_amount ?? 0, currency)}
                                                    </p>
                                                    <p className="text-xs text-gray-600">
                                                        {t('checkoutModal.remainingAmount', 'Remaining')}: {formatCurrency(
                                                            splitSettlement?.remaining_amount ?? Math.max(0, splitOrderTotal - Number(splitSettlement?.paid_amount || 0)),
                                                            currency
                                                        )}
                                                    </p>
                                                </div>
                                                <button
                                                    type="button"
                                                    disabled={isLoadingSplitOrder}
                                                    onClick={() => loadSplitOrderData({ planExpected: true }).catch(() => {})}
                                                    className="rounded-lg border border-amber-300 px-3 py-2 text-xs font-semibold text-amber-900 disabled:opacity-50"
                                                >
                                                    {t('checkoutModal.refreshSettlement', 'Refresh')}
                                                </button>
                                            </div>
                                            {splitSettlement?.payments?.map((payment, index) => {
                                                const status = String(payment.payment_status || 'Pending');
                                                const method = payment.payment_method || '';
                                                const isCash = method.toLowerCase() === 'cash';
                                                return (
                                                    <div key={`${payment.payer}-${index}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 p-3">
                                                        <div className="min-w-[45%]">
                                                            <p className="font-semibold text-gray-900">{payment.payer}</p>
                                                            <p className="text-xs text-gray-600">
                                                                {formatCurrency(payment.amount, currency)} · {getSplitTenderLabel(method)} · {getSplitStatusLabel(status)}
                                                            </p>
                                                            {(payment.receipt_reference || payment.receipt_ref) && (
                                                                <p className="text-xs text-gray-500">
                                                                    {t('checkoutModal.receiptReference', 'Receipt')}: {payment.receipt_reference || payment.receipt_ref}
                                                                </p>
                                                            )}
                                                        </div>
                                                        {status.toLowerCase() !== 'paid' && isCash && (
                                                            <button
                                                                type="button"
                                                                disabled={confirmingPayerIndex !== null || isLoadingSplitOrder}
                                                                onClick={() => handleConfirmCashShare(index)}
                                                                className="rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                                                            >
                                                                {confirmingPayerIndex === index
                                                                    ? t('checkoutModal.confirmingCashShare', 'Confirming...')
                                                                    : t('checkoutModal.confirmCashShare', 'Confirm cash received')}
                                                            </button>
                                                        )}
                                                        {status.toLowerCase() === 'paid' && (
                                                            <button
                                                                type="button"
                                                                onClick={() => handlePrintSplitShareReceipt(payment)}
                                                                className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-800"
                                                            >
                                                                {t('checkoutModal.printShareReceipt', 'Print payer receipt')}
                                                            </button>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                            {splitSettlement?.payments?.some(payment => (
                                                String(payment.payment_status || '').toLowerCase() !== 'paid'
                                                && String(payment.payment_method || '').toLowerCase() !== 'cash'
                                            )) && (
                                                <p className="rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm text-orange-900" role="alert">
                                                    {t('checkoutModal.nonCashSharePending', 'The split API currently confirms cash shares only. Non-cash shares remain pending and cannot be marked paid here.')}
                                                </p>
                                            )}
                                        </div>
                                    ) : (
                                        <>
                                    <div className="grid grid-cols-3 gap-1 rounded-xl bg-gray-100 p-1">
                                        {[
                                            ['equal', 'checkoutModal.equalSplit', 'Equal'],
                                            ['custom', 'checkoutModal.customSplit', 'Custom amounts'],
                                            ['items', 'checkoutModal.itemsSplit', 'By items']
                                        ].map(([mode, key, fallback]) => (
                                            <button
                                                key={mode}
                                                type="button"
                                                aria-pressed={splitMode === mode}
                                                disabled={isCreatingSplitPlan}
                                                onClick={() => {
                                                    splitIdempotencyKeyRef.current = null;
                                                    setSplitMode(mode);
                                                }}
                                                className={`rounded-lg px-2 py-2 text-xs font-semibold disabled:opacity-50 ${
                                                    splitMode === mode ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
                                                }`}
                                            >
                                                {t(key, fallback)}
                                            </button>
                                        ))}
                                    </div>
                                    <p className="text-xs text-gray-600">
                                        {t('checkoutModal.tenderBoundary', 'Only cash shares can currently be confirmed with this split API. Other tender types will stay pending.')}
                                    </p>
                                    {splitMode === 'items' && (
                                        <div className="space-y-2 rounded-xl border border-gray-200 p-3">
                                            <p className="text-sm font-semibold">{t('checkoutModal.orderItems', 'Order items')}</p>
                                            {splitOrder?.items?.length ? splitOrder.items.map((item, itemIndex) => (
                                                <div key={`${itemIndex}-${getOrderLineName(item)}`} className="text-sm">
                                                    <span>{itemIndex + 1}. {getOrderLineName(item) || t('item', 'Item')} × {getOrderLineQuantity(item)}</span>
                                                </div>
                                            )) : (
                                                <p className="text-sm text-gray-600">{t('checkoutModal.noOrderItems', 'No saved order items are available for allocation.')}</p>
                                            )}
                                        </div>
                                    )}
                                    {splitMode === 'custom' && splitDifference !== 0 && splitOrderTotal !== null && (
                                        <p className="text-sm font-medium text-red-700" role="alert" aria-live="polite">
                                            {splitDifference > 0
                                                ? t('checkoutModal.splitValidation.shortfall', {
                                                    amount: formatCurrency(splitDifference, currency),
                                                    defaultValue: 'Split is short by {{amount}}.'
                                                })
                                                : t('checkoutModal.splitValidation.overage', {
                                                    amount: formatCurrency(Math.abs(splitDifference), currency),
                                                    defaultValue: 'Split is over by {{amount}}.'
                                                })}
                                        </p>
                                    )}
                                    {splitValidationError && splitOrderTotal !== null && !(
                                        splitMode === 'custom' && splitValidationError === 'totalMismatch'
                                    ) && (
                                        <p className="text-sm font-medium text-red-700" role="alert" aria-live="polite">
                                            {t(
                                                `checkoutModal.splitValidation.${splitValidationError}`,
                                                'Review payer names, amounts, and item quantities before continuing.'
                                            )}
                                        </p>
                                    )}
                                    <div className="space-y-3">
                                        {splitPayments.map((payment, index) => (
                                            <div key={index} className="space-y-3 rounded-xl border border-gray-200 p-3">
                                                <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                                                <div>
                                                    <label className="mb-1 block text-xs font-semibold text-gray-700">
                                                        {t('checkoutModal.payer', 'Payer')} {index + 1}
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={payment.payer}
                                                        maxLength={100}
                                                        disabled={isCreatingSplitPlan}
                                                        onChange={(event) => updateSplitPayments((current) => current.map((item, itemIndex) => (
                                                            itemIndex === index ? { ...item, payer: event.target.value } : item
                                                        )))}
                                                        placeholder={t('checkoutModal.payerName', 'Payer name')}
                                                        className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="mb-1 block text-xs font-semibold text-gray-700">
                                                        {t('checkoutModal.paymentTender', 'Tender')}
                                                    </label>
                                                    <div className="w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2.5 text-sm text-gray-700">
                                                        {t('checkoutModal.tenderCash', 'Cash')}
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    aria-label={t('checkoutModal.removePayer', 'Remove payer')}
                                                    disabled={splitPayments.length <= 2 || isCreatingSplitPlan}
                                                    onClick={() => updateSplitPayments((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                                                    className="mb-1 rounded-lg px-2 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                                                >
                                                    <IoMdClose size={18} />
                                                </button>
                                                </div>
                                                {splitMode === 'custom' && (
                                                    <div className="mt-3">
                                                        <label className="mb-1 block text-xs font-semibold text-gray-700">
                                                            {t('checkoutModal.share', 'Amount')} ({currency})
                                                        </label>
                                                        <input
                                                            type="number"
                                                            min="1"
                                                            step="1"
                                                            value={payment.amount}
                                                            disabled={isCreatingSplitPlan}
                                                            onChange={(event) => updateSplitPayments((current) => current.map((item, itemIndex) => (
                                                                itemIndex === index ? { ...item, amount: event.target.value } : item
                                                            )))}
                                                            className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                                                        />
                                                    </div>
                                                )}
                                                {splitMode === 'items' && splitOrder?.items?.map((item, itemIndex) => (
                                                    <div key={`${index}-${itemIndex}`} className="mt-3 grid grid-cols-[1fr_6rem] items-center gap-3">
                                                        <label className="text-xs text-gray-700">
                                                            {getOrderLineName(item) || t('item', 'Item')} ({t('checkoutModal.quantity', 'quantity')}: {getOrderLineQuantity(item)})
                                                        </label>
                                                        <input
                                                            type="number"
                                                            min="0"
                                                            max={getOrderLineQuantity(item)}
                                                            step="1"
                                                            value={payment.allocations?.[itemIndex] ?? 0}
                                                            disabled={isCreatingSplitPlan}
                                                            aria-label={`${payment.payer || `${t('checkoutModal.payer', 'Payer')} ${index + 1}`} - ${getOrderLineName(item) || t('item', 'Item')}`}
                                                            onChange={(event) => updateSplitPayments((current) => current.map((entry, entryIndex) => (
                                                                entryIndex === index
                                                                    ? { ...entry, allocations: { ...entry.allocations, [itemIndex]: event.target.value } }
                                                                    : entry
                                                            )))}
                                                            className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                                                        />
                                                    </div>
                                                ))}
                                            </div>
                                        ))}
                                    </div>
                                    <button
                                        type="button"
                                        disabled={splitPayments.length >= 100 || isCreatingSplitPlan}
                                        onClick={() => updateSplitPayments((current) => [
                                            ...current,
                                            { payer: '', payment_method: 'Cash', amount: '', allocations: {} }
                                        ])}
                                        className="text-sm font-semibold text-amber-700 hover:text-amber-800 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                        + {t('checkoutModal.addPayer', 'Add payer')}
                                    </button>
                                    <div className="rounded-2xl border border-amber-100 bg-amber-50/60 p-4">
                                        {splitMode === 'custom' && (
                                            <div className="flex justify-between text-sm">
                                                <span className="text-gray-600">{t('checkoutModal.splitTotal', 'Shares total')}</span>
                                                <span className="font-semibold text-gray-900">
                                                    {formatCurrency(splitSharesTotal, currency)}
                                                </span>
                                            </div>
                                        )}
                                        <div className={splitMode === 'custom' ? 'mt-1 flex justify-between text-sm' : 'flex justify-between text-sm'}>
                                            <span className="text-gray-600">{t('checkoutModal.orderTotal', 'Order Total')}</span>
                                            <span className="font-semibold text-gray-900">
                                                {splitOrderTotal === null
                                                    ? t('checkoutModal.orderTotalUnavailable', 'Unavailable')
                                                    : formatCurrency(splitOrderTotal, currency)}
                                            </span>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleProcessSplitPayment}
                                        disabled={
                                            isCreatingSplitPlan ||
                                            isApplyingDiscount ||
                                            isLoadingSplitOrder ||
                                            Boolean(cardAttemptId || momoActive || isCreatingStripeLink) ||
                                            splitOrderTotal === null ||
                                            Boolean(splitOrderLoadError) ||
                                            hasSplitPlan ||
                                            splitValidationError !== null
                                        }
                                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 py-3 text-sm font-semibold text-white shadow-md transition-colors hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        {isCreatingSplitPlan
                                            ? t('checkoutModal.creatingSplitPlan', 'Creating split plan...')
                                            : t('checkoutModal.createSplitPlan', 'Create split plan')}
                                    </button>
                                        </>
                                    )}
                                </div>
                            ) : (
                                <>
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">
                                    {t('checkoutModal.tenderedAmount', 'Cash Tendered')} ({currency})
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={tenderedAmount}
                                    onChange={(e) => setTenderedAmount(e.target.value)}
                                    className="w-full px-4 py-3 text-lg font-bold border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-poppins"
                                />
                            </div>

                            {/* Quick Tender Amount Buttons */}
                            <div className="flex flex-wrap gap-2">
                                {[normalizedOrderTotal, Math.ceil(normalizedOrderTotal / 1000) * 1000, Math.ceil(normalizedOrderTotal / 5000) * 5000, Math.ceil(normalizedOrderTotal / 10000) * 10000].filter((v, i, a) => v >= normalizedOrderTotal && a.indexOf(v) === i).map((amt) => (
                                    <button
                                        key={amt}
                                        type="button"
                                        onClick={() => setTenderedAmount(amt)}
                                        className="px-3 py-1.5 text-xs bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-lg font-semibold transition-colors cursor-pointer"
                                    >
                                        {formatCurrency(amt, currency)}
                                    </button>
                                ))}
                            </div>

                            {/* Summary Card */}
                            <div className="bg-amber-50/60 border border-amber-100 rounded-2xl p-4 space-y-2">
                                <div className="flex justify-between text-xs text-gray-600">
                                    <span>{t('checkoutModal.orderTotal', 'Order Total')}:</span>
                                    <span className="font-semibold text-gray-900">{formatCurrency(normalizedOrderTotal, currency)}</span>
                                </div>
                                <div className="flex justify-between text-xs text-gray-600">
                                    <span>{t('checkoutModal.cashReceived', 'Cash Received')}:</span>
                                    <span className="font-semibold text-gray-900">{formatCurrency(Number(tenderedAmount) || 0, currency)}</span>
                                </div>
                                <div className="flex justify-between text-sm font-bold text-gray-900 pt-2 border-t border-amber-200/60">
                                    <span className="text-amber-900">{t('checkoutModal.changeDue', 'Change Due')}:</span>
                                    <span className="text-amber-800 text-base">{formatCurrency(changeDue, currency)}</span>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={handleProcessCashPayment}
                                disabled={isApplyingDiscount || isProcessingCash || Number(tenderedAmount) < normalizedOrderTotal || hasSplitPlan || !splitStatusReady || isLoadingSplitOrder || Boolean(splitOrderLoadError)}
                                className="w-full bg-amber-600 hover:bg-amber-700 text-white py-3 rounded-xl font-semibold text-sm shadow-md transition-colors disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                            >
                                {isProcessingCash ? (
                                    <>
                                        <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                        </svg>
                                        <span>{t('checkoutModal.recordingCash', 'Recording Cash Payment...')}</span>
                                    </>
                                ) : (
                                    <>
                                        <FiCheckCircle className="text-base" />
                                        <span>{t('checkoutModal.completeCashButton', 'Complete Cash Payment')}</span>
                                    </>
                                )}
                            </button>
                                </>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
