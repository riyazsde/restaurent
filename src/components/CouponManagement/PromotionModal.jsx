import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from '../common/Modal';
import { useRestaurant } from '../../hooks/queries/usePos';
import { resolveCurrencySymbol } from '../../utils/currencyUtils';

const toDateTimeLocal = (value) => {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
};

const emptyForm = () => ({
    coupon_name: '',
    coupon_code: '',
    category: '',
    offer: '',
    discount_type: '',
    discount_value: '',
    valid_from: '',
    valid_to: '',
    minimum_order_amount: '',
    applicable_item_ids: '',
    usage_limit: '',
    Status: true
});

const PromotionModal = ({ isOpen, onClose, onSubmit, initialData = null, isSubmitting = false }) => {
    const { t } = useTranslation('common');
    const { data: restaurantData } = useRestaurant();
    const currency = resolveCurrencySymbol(restaurantData?.currency);

    const [formData, setFormData] = useState(emptyForm);
    const [validationError, setValidationError] = useState('');

    useEffect(() => {
        if (initialData) {
            setFormData({
                ...emptyForm(),
                coupon_name: initialData.coupon_name || '',
                coupon_code: initialData.coupon_code || '',
                category: initialData.category || '',
                offer: initialData.offer || '',
                discount_type: initialData.discount_type || '',
                discount_value: initialData.discount_value ?? '',
                valid_from: toDateTimeLocal(initialData.valid_from),
                valid_to: toDateTimeLocal(initialData.valid_to),
                minimum_order_amount: initialData.minimum_order_amount ?? '',
                applicable_item_ids: Array.isArray(initialData.applicable_item_ids)
                    ? initialData.applicable_item_ids.join(', ')
                    : '',
                usage_limit: initialData.usage_limit ?? '',
                Status: initialData.Status ?? true
            });
        } else {
            setFormData(emptyForm());
        }
        setValidationError('');
    }, [initialData, isOpen]);

    const handleSubmit = (e) => {
        e.preventDefault();
        const hasDiscountRule = formData.discount_type || formData.discount_value !== '';
        const discountValue = Number(formData.discount_value);
        if (hasDiscountRule && (
            !formData.discount_type
            || !Number.isFinite(discountValue)
            || discountValue <= 0
        )) {
            setValidationError(t(
                'promotions.discountRuleRequired',
                'Choose a discount type and enter a discount value greater than zero.'
            ));
            return;
        }

        const applicableItemIds = formData.applicable_item_ids
            .split(',')
            .map((itemId) => itemId.trim())
            .filter(Boolean)
            .map((itemId) => /^\d+$/.test(itemId) ? Number(itemId) : itemId);
        onSubmit({
            ...formData,
            discount_type: formData.discount_type || undefined,
            discount_value: hasDiscountRule ? discountValue : undefined,
            valid_from: formData.valid_from ? new Date(formData.valid_from).toISOString() : undefined,
            valid_to: formData.valid_to ? new Date(formData.valid_to).toISOString() : undefined,
            minimum_order_amount: formData.minimum_order_amount === ''
                ? undefined
                : Number(formData.minimum_order_amount),
            applicable_item_ids: applicableItemIds,
            usage_limit: formData.usage_limit === '' ? undefined : Number(formData.usage_limit),
            ...(initialData ? { Promotion_id: initialData.Promotion_id ?? initialData.id ?? initialData._id } : {})
        });
    };

    return (
        <Modal 
            isOpen={isOpen} 
            onClose={onClose} 
            maxWidth="max-w-[440px]" 
            showCloseButton={false}
        >
            <div className="font-poppins px-1 py-1">
                <h2 className="text-xl sm:text-[22px] font-bold text-center text-[#982B4E] mb-6">
                    {initialData 
                        ? t('promotions.editPromotion', 'Edit Promotion') 
                        : t('promotions.addNew', 'Add New Promotion')}
                </h2>

                <form onSubmit={handleSubmit} className="max-h-[75vh] space-y-4 overflow-y-auto px-1">
                    <div>
                        <label className="block text-[11px] font-bold text-gray-800 uppercase tracking-wider mb-1.5">
                            {t('promotions.couponName', 'COUPON NAME')}
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.coupon_name}
                            onChange={(e) => setFormData({ ...formData, coupon_name: e.target.value })}
                            placeholder={t('promotions.couponNamePlaceholder', 'Enter coupon name')}
                            className="w-full h-11 px-4 rounded-xl border-[1.5px] border-[#E5989B] focus:border-[#982B4E] focus:outline-none text-sm text-gray-900 placeholder-gray-400 transition-colors"
                        />
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold text-gray-800 uppercase tracking-wider mb-1.5">
                            {t('promotions.couponCode', 'COUPON CODE')}
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.coupon_code}
                            onChange={(e) => setFormData({ ...formData, coupon_code: e.target.value.toUpperCase() })}
                            placeholder={t('promotions.couponCodePlaceholder', 'Enter coupon code')}
                            className="w-full h-11 px-4 rounded-xl border-[1.5px] border-[#E5989B] focus:border-[#982B4E] focus:outline-none text-sm font-medium text-gray-900 placeholder-gray-400 transition-colors uppercase"
                        />
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold text-gray-800 uppercase tracking-wider mb-1.5">
                            {t('promotions.category', 'CATAGORY')}
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.category}
                            onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                            placeholder={t('promotions.categoryPlaceholder', 'e.g. Happy hour discount')}
                            className="w-full h-11 px-4 rounded-xl border-[1.5px] border-[#E5989B] focus:border-[#982B4E] focus:outline-none text-sm text-gray-900 placeholder-gray-400 transition-colors"
                        />
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold text-gray-800 uppercase tracking-wider mb-1.5">
                            {t('promotions.offer', 'OFFER')}
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.offer}
                            onChange={(e) => setFormData({ ...formData, offer: e.target.value })}
                            placeholder={t('promotions.offerPlaceholder', {
                                currency,
                                defaultValue: currency ? `50% Off on ${currency} 199` : '50% Off on 199'
                            })}
                            className="w-full h-11 px-4 rounded-xl border-[1.5px] border-[#E5989B] focus:border-[#982B4E] focus:outline-none text-sm text-gray-900 placeholder-gray-400 transition-colors"
                        />
                    </div>

                    <div className="rounded-xl border border-gray-200 p-3 space-y-3">
                        <p className="text-xs leading-relaxed text-gray-600">
                            {t(
                                'promotions.redeemableRuleHint',
                                'To redeem this coupon in POS, configure a structured discount rule. Leave the type and value empty for a non-redeemable promotion.'
                            )}
                        </p>
                        <div>
                            <label htmlFor="promotion-discount-type" className="block text-[11px] font-bold text-gray-800 uppercase tracking-wider mb-1.5">
                                {t('promotions.discountType', 'DISCOUNT TYPE')}
                            </label>
                            <select
                                id="promotion-discount-type"
                                value={formData.discount_type}
                                onChange={(e) => setFormData({ ...formData, discount_type: e.target.value })}
                                className="w-full h-11 px-4 rounded-xl border-[1.5px] border-[#E5989B] focus:border-[#982B4E] focus:outline-none text-sm text-gray-900"
                            >
                                <option value="">{t('promotions.noStructuredRule', 'No structured rule')}</option>
                                <option value="fixed">{t('promotions.fixedDiscount', 'Fixed amount')}</option>
                                <option value="percentage">{t('promotions.percentageDiscount', 'Percentage')}</option>
                            </select>
                        </div>
                        <div>
                            <label htmlFor="promotion-discount-value" className="block text-[11px] font-bold text-gray-800 uppercase tracking-wider mb-1.5">
                                {t('promotions.discountValue', 'DISCOUNT VALUE')}
                                {formData.discount_type === 'fixed' ? ` (${currency})` : formData.discount_type === 'percentage' ? ' (%)' : ''}
                            </label>
                            <input
                                id="promotion-discount-value"
                                type="number"
                                min="0"
                                step="any"
                                value={formData.discount_value}
                                onChange={(e) => setFormData({ ...formData, discount_value: e.target.value })}
                                className="w-full h-11 px-4 rounded-xl border-[1.5px] border-[#E5989B] focus:border-[#982B4E] focus:outline-none text-sm text-gray-900"
                            />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <label className="block text-[11px] font-bold text-gray-800 uppercase tracking-wider">
                                {t('promotions.validFrom', 'VALID FROM')}
                                <input
                                    type="datetime-local"
                                    value={formData.valid_from}
                                    onChange={(e) => setFormData({ ...formData, valid_from: e.target.value })}
                                    className="mt-1 w-full h-11 px-3 rounded-xl border-[1.5px] border-[#E5989B] focus:border-[#982B4E] focus:outline-none text-xs font-normal text-gray-900"
                                />
                            </label>
                            <label className="block text-[11px] font-bold text-gray-800 uppercase tracking-wider">
                                {t('promotions.validTo', 'VALID TO')}
                                <input
                                    type="datetime-local"
                                    value={formData.valid_to}
                                    onChange={(e) => setFormData({ ...formData, valid_to: e.target.value })}
                                    className="mt-1 w-full h-11 px-3 rounded-xl border-[1.5px] border-[#E5989B] focus:border-[#982B4E] focus:outline-none text-xs font-normal text-gray-900"
                                />
                            </label>
                        </div>
                        <label className="block text-[11px] font-bold text-gray-800 uppercase tracking-wider">
                            {t('promotions.minimumOrderAmount', 'MINIMUM ORDER AMOUNT')} ({currency})
                            <input
                                type="number"
                                min="0"
                                step="any"
                                value={formData.minimum_order_amount}
                                onChange={(e) => setFormData({ ...formData, minimum_order_amount: e.target.value })}
                                className="mt-1 w-full h-11 px-4 rounded-xl border-[1.5px] border-[#E5989B] focus:border-[#982B4E] focus:outline-none text-sm font-normal text-gray-900"
                            />
                        </label>
                        <label className="block text-[11px] font-bold text-gray-800 uppercase tracking-wider">
                            {t('promotions.applicableItemIds', 'APPLICABLE ITEM IDS')}
                            <input
                                type="text"
                                value={formData.applicable_item_ids}
                                onChange={(e) => setFormData({ ...formData, applicable_item_ids: e.target.value })}
                                placeholder={t('promotions.applicableItemIdsPlaceholder', 'Leave empty for all items')}
                                className="mt-1 w-full h-11 px-4 rounded-xl border-[1.5px] border-[#E5989B] focus:border-[#982B4E] focus:outline-none text-sm font-normal text-gray-900 placeholder-gray-400"
                            />
                        </label>
                        <label className="block text-[11px] font-bold text-gray-800 uppercase tracking-wider">
                            {t('promotions.usageLimit', 'USAGE LIMIT')}
                            <input
                                type="number"
                                min="1"
                                step="1"
                                value={formData.usage_limit}
                                onChange={(e) => setFormData({ ...formData, usage_limit: e.target.value })}
                                className="mt-1 w-full h-11 px-4 rounded-xl border-[1.5px] border-[#E5989B] focus:border-[#982B4E] focus:outline-none text-sm font-normal text-gray-900"
                            />
                        </label>
                    </div>

                    {validationError && (
                        <p className="text-sm text-red-700" role="alert">{validationError}</p>
                    )}

                    <div className="pt-3">
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="w-full h-12 rounded-full bg-gradient-to-r from-[#982B4E] to-[#E5989B] text-white font-bold text-sm tracking-wider uppercase shadow-md hover:opacity-95 active:scale-[0.99] transition-all flex items-center justify-center disabled:opacity-60 cursor-pointer"
                        >
                            {isSubmitting 
                                ? t('promotions.saving', 'SAVING...') 
                                : t('promotions.save', 'SAVE')}
                        </button>
                    </div>
                </form>
            </div>
        </Modal>
    );
};

export default PromotionModal;
