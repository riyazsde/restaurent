import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { gatewayPaymentsApi } from '../../api/gatewayPayments.api';

const PROVIDERS = [
    { value: 'mtn', label: 'MTN Mobile Money', country: 'CI' },
    { value: 'wave', label: 'Wave', country: 'CI' },
    { value: 'orange', label: 'Orange Money', country: 'CI' },
    { value: 'moov', label: 'Moov Money / Flooz', country: 'TG' }
];

const getRestaurantName = (restaurant) => (
    restaurant?.restaurant_name
    || restaurant?.restaurantName
    || restaurant?.business_name
    || restaurant?.store_name
    || restaurant?.name
    || restaurant?.Name
    || 'Restaurant'
);

const getOwnerId = (restaurant) => (
    restaurant?.Owner_User_id
    ?? restaurant?.owner_user_id
    ?? restaurant?.ownerUserId
    ?? restaurant?.Owner_UserId
    ?? restaurant?.user_id
    ?? restaurant?.restaurant_owner_id
);

const getClientId = (restaurant) => (
    restaurant?.Clients_id
    ?? restaurant?.clients_id
    ?? restaurant?.client_id
    ?? restaurant?.Client_id
);

export default function PaymentConnectorsModal({ isOpen, onClose, restaurant }) {
    const { t } = useTranslation('settings');
    const [provider, setProvider] = useState('mtn');
    const [environment, setEnvironment] = useState('test');
    const [merchantAccountId, setMerchantAccountId] = useState('');
    const [connectorUrl, setConnectorUrl] = useState('');
    const [connectorToken, setConnectorToken] = useState('');
    const [fieldErrors, setFieldErrors] = useState({});
    const [isSaving, setIsSaving] = useState(false);
    const [confirmation, setConfirmation] = useState(null);

    const ownerId = getOwnerId(restaurant);
    const clientId = getClientId(restaurant);
    const ownerIdMissing = ownerId === undefined || ownerId === null || String(ownerId).trim() === '';
    const restaurantName = getRestaurantName(restaurant);
    const selectedProvider = useMemo(
        () => PROVIDERS.find((item) => item.value === provider) || PROVIDERS[0],
        [provider]
    );

    useEffect(() => {
        if (!isOpen) return;
        setProvider('mtn');
        setEnvironment('test');
        setMerchantAccountId('');
        setConnectorUrl('');
        setConnectorToken('');
        setFieldErrors({});
        setConfirmation(null);
    }, [isOpen, restaurant]);

    if (!isOpen) return null;

    const validate = () => {
        const errors = {};
        if (ownerIdMissing) {
            errors.owner = t(
                'gatewayConnect.paymentConnectors.ownerLinkMissing',
                'Link a restaurant owner to configure payment connectors'
            );
        }
        if (!merchantAccountId.trim()) {
            errors.merchantAccountId = t('gatewayConnect.paymentConnectors.walletRequired', 'Merchant wallet ID is required.');
        }
        if (!connectorToken.trim()) {
            errors.connectorToken = t('gatewayConnect.paymentConnectors.tokenRequired', 'Connector token is required.');
        }

        let parsedUrl;
        if (!connectorUrl.trim()) {
            errors.connectorUrl = t('gatewayConnect.paymentConnectors.urlRequired', 'Connector HTTPS origin is required.');
        } else {
            try {
                parsedUrl = new URL(connectorUrl.trim());
                if (
                    parsedUrl.protocol !== 'https:'
                    || parsedUrl.pathname !== '/'
                    || parsedUrl.search
                    || parsedUrl.hash
                    || parsedUrl.port
                    || parsedUrl.username
                    || parsedUrl.password
                ) {
                    errors.connectorUrl = t(
                        'gatewayConnect.paymentConnectors.urlInvalid',
                        'Use HTTPS with a hostname only and no path, port, query, fragment, or credentials.'
                    );
                }
            } catch {
                errors.connectorUrl = t(
                    'gatewayConnect.paymentConnectors.urlInvalid',
                    'Use HTTPS with a hostname only and no path, port, query, fragment, or credentials.'
                );
            }
        }
        setFieldErrors(errors);
        return Object.keys(errors).length === 0;
    };

    const handleSave = async (event) => {
        event.preventDefault();
        if (!validate()) return;

        setIsSaving(true);
        setConfirmation(null);
        try {
            const response = await gatewayPaymentsApi.provisionConnector(
                Number(ownerId),
                selectedProvider.country,
                selectedProvider.value,
                environment,
                {
                    merchant_account_id: merchantAccountId.trim(),
                    connector_url: new URL(connectorUrl.trim()).origin,
                    connector_token: connectorToken
                }
            );
            const result = response?.data?.data ?? response?.data ?? {};
            setConfirmation({
                provider: result.provider || selectedProvider.value,
                country: result.country || selectedProvider.country,
                environment: result.environment || environment,
                merchantAccountId: result.merchant_account_id || merchantAccountId.trim()
            });
            setConnectorToken('');
            setFieldErrors({});
            toast.success(t(
                'paymentConnectors.saved',
                'Saved. Awaiting restaurant owner activation.'
            ));
        } catch (error) {
            const status = error?.response?.status;
            const message = error?.response?.data?.message
                || error?.response?.data?.data?.message
                || error?.message
                || t('gatewayConnect.paymentConnectors.saveError', 'Unable to save the payment connector.');
            const errors = {};
            if (status === 401 || status === 403) {
                errors.owner = t(
                    'gatewayConnect.paymentConnectors.authorizationError',
                    'Sign in again or use an authorized platform-admin account.'
                );
            } else if (status === 404) {
                errors.owner = t(
                    'gatewayConnect.paymentConnectors.restaurantNotFound',
                    'Verify that the linked owner ID belongs to an active restaurant in this deployment.'
                );
            } else if (status === 503) {
                errors.connectorUrl = t(
                    'gatewayConnect.paymentConnectors.encryptionError',
                    'Gateway encryption is unavailable. Contact the backend deployment owner.'
                );
            } else {
                errors.save = message;
            }
            setFieldErrors(errors);
            toast.error(message);
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4">
            <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="payment-connectors-title"
                className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
            >
                <div className="flex items-start justify-between border-b border-gray-100 px-5 py-4">
                    <div>
                        <h2 id="payment-connectors-title" className="text-lg font-bold text-gray-900">
                            {t('gatewayConnect.paymentConnectors.title', 'Payment Connectors')}
                        </h2>
                        <p className="mt-1 text-sm text-gray-600">{restaurantName}</p>
                        {clientId !== undefined && clientId !== null && (
                            <p className="mt-0.5 text-xs text-gray-500">
                                {t('gatewayConnect.paymentConnectors.clientId', 'Client ID')}: {clientId}
                            </p>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={t('buttons.close', 'Close')}
                        className="rounded-lg px-2 py-1 text-xl text-gray-500 hover:bg-gray-100"
                    >
                        ×
                    </button>
                </div>

                <form onSubmit={handleSave} className="space-y-4 p-5">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <p className="text-xs font-medium text-slate-600">
                            {t('gatewayConnect.paymentConnectors.ownerId', 'Linked owner ID')}
                        </p>
                        <p className={`mt-1 font-mono text-sm font-semibold ${ownerIdMissing ? 'text-red-700' : 'text-slate-900'}`}>
                            {ownerIdMissing ? t('gatewayConnect.paymentConnectors.notLinked', 'Not linked') : ownerId}
                        </p>
                        {ownerIdMissing && (
                            <p className="mt-2 text-xs text-red-700">
                                {t(
                                    'gatewayConnect.paymentConnectors.ownerLinkMissing',
                                    'Link a restaurant owner to configure payment connectors'
                                )}
                            </p>
                        )}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                        <label className="text-sm font-semibold text-gray-700">
                            {t('gatewayConnect.paymentConnectors.provider', 'Provider')}
                            <select
                                value={provider}
                                onChange={(event) => {
                                    setProvider(event.target.value);
                                    setConfirmation(null);
                                }}
                                className="mt-1.5 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                            >
                                {PROVIDERS.map((item) => (
                                    <option key={item.value} value={item.value}>
                                        {item.label} ({item.country})
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="text-sm font-semibold text-gray-700">
                            {t('gatewayConnect.paymentConnectors.environment', 'Environment')}
                            <select
                                value={environment}
                                onChange={(event) => {
                                    setEnvironment(event.target.value);
                                    setConfirmation(null);
                                }}
                                className="mt-1.5 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                            >
                                <option value="test">{t('gatewayConnect.paymentConnectors.test', 'TEST')}</option>
                                <option value="live">{t('gatewayConnect.paymentConnectors.live', 'LIVE')}</option>
                            </select>
                        </label>
                    </div>

                    <label className="block text-sm font-semibold text-gray-700">
                        {t('gatewayConnect.paymentConnectors.wallet', 'Merchant wallet ID')} *
                        <input
                            value={merchantAccountId}
                            onChange={(event) => setMerchantAccountId(event.target.value)}
                            className="mt-1.5 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                        />
                        {fieldErrors.merchantAccountId && (
                            <span className="mt-1 block text-xs text-red-700">{fieldErrors.merchantAccountId}</span>
                        )}
                    </label>

                    <label className="block text-sm font-semibold text-gray-700">
                        {t('gatewayConnect.paymentConnectors.connectorUrl', 'Connector HTTPS origin')} *
                        <input
                            type="url"
                            value={connectorUrl}
                            onChange={(event) => setConnectorUrl(event.target.value)}
                            placeholder="https://connector.example.com"
                            className="mt-1.5 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                        />
                        {fieldErrors.connectorUrl && (
                            <span className="mt-1 block text-xs text-red-700">{fieldErrors.connectorUrl}</span>
                        )}
                    </label>

                    <label className="block text-sm font-semibold text-gray-700">
                        {t('gatewayConnect.paymentConnectors.connectorToken', 'Connector token')} *
                        <input
                            type="password"
                            autoComplete="new-password"
                            value={connectorToken}
                            onChange={(event) => setConnectorToken(event.target.value)}
                            className="mt-1.5 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                        />
                        {fieldErrors.connectorToken && (
                            <span className="mt-1 block text-xs text-red-700">{fieldErrors.connectorToken}</span>
                        )}
                    </label>

                    {confirmation && (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
                            <p className="font-semibold">{t('gatewayConnect.paymentConnectors.saved', 'Saved · awaiting restaurant owner activation')}</p>
                            <p className="mt-1">
                                {confirmation.provider} · {confirmation.country} · {String(confirmation.environment).toUpperCase()}
                            </p>
                            <p className="mt-1 font-mono text-xs">
                                {t('gatewayConnect.paymentConnectors.wallet', 'Merchant wallet ID')}: {confirmation.merchantAccountId}
                            </p>
                        </div>
                    )}
                    {fieldErrors.save && (
                        <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                            {fieldErrors.save}
                        </p>
                    )}

                    <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                        >
                            {t('buttons.cancel', 'Cancel')}
                        </button>
                        <button
                            type="submit"
                            disabled={isSaving || ownerIdMissing}
                            className="rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {isSaving
                                ? t('gatewayConnect.paymentConnectors.saving', 'Saving...')
                                : t('gatewayConnect.paymentConnectors.saveConnector', 'Save connector')}
                        </button>
                    </div>
                </form>
            </section>
        </div>
    );
}
