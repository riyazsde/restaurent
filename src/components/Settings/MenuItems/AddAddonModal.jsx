import React from 'react';
import { useTranslation } from 'react-i18next';

const AddAddonModal = ({ isOpen, onClose, newAddon, setNewAddon, onSave, isLoading, editingAddon }) => {
    const { t } = useTranslation('settings');

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl p-6 w-full max-w-md shadow-lg relative">
                <button
                    type="button"
                    onClick={onClose}
                    aria-label={t('menuItems.cancel')}
                    className="absolute top-4 right-4 text-2xl text-gray-600 hover:text-black"
                >
                    ×
                </button>

                <h2 className="text-2xl font-bold mb-6" style={{ fontFamily: 'Manrope' }}>
                    {t(editingAddon ? 'menuItems.editAddon' : 'menuItems.addAddon')}
                </h2>

                <div className="space-y-4" style={{ fontFamily: 'Poppins' }}>
                    <div>
                        <label className="block text-base font-medium mb-2">{t('menuItems.addonName')}</label>
                        <input
                            type="text"
                            value={newAddon.name}
                            onChange={(e) => setNewAddon({ ...newAddon, name: e.target.value })}
                            placeholder={t('menuItems.addonNamePlaceholder')}
                            className="w-full px-4 py-3 rounded-lg text-base"
                            style={{
                                background: 'linear-gradient(180deg, rgba(106, 27, 154, 0.1) 0%, rgba(211, 47, 47, 0.1) 100%)',
                            }}
                        />
                    </div>

                    <div>
                        <label className="block text-base font-medium mb-2">{t('menuItems.addonPrice')}</label>
                        <input
                            type="number"
                            value={newAddon.price}
                            onChange={(e) => setNewAddon({ ...newAddon, price: e.target.value })}
                            placeholder={t('menuItems.addonPricePlaceholder')}
                            className="w-full px-4 py-3 rounded-lg text-base"
                            style={{
                                background: 'linear-gradient(180deg, rgba(106, 27, 154, 0.1) 0%, rgba(211, 47, 47, 0.1) 100%)',
                            }}
                        />
                        <p className="text-sm text-gray-600 mt-1">{t('menuItems.addonPriceNote')}</p>
                    </div>

                    <button
                        type="button"
                        onClick={onSave}
                        disabled={isLoading}
                        className="w-full py-3 rounded-lg text-white text-lg font-medium hover:opacity-90 disabled:opacity-50"
                        style={{
                            background: 'linear-gradient(180deg, #6A1B9A 0%, #D32F2F 100%)',
                        }}
                    >
                        {isLoading ? t('menuItems.saving') : t(editingAddon ? 'menuItems.update' : 'menuItems.save')}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default AddAddonModal;
