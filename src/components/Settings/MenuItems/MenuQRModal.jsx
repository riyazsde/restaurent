import React from 'react';
import { FiExternalLink, FiX } from 'react-icons/fi';
import { useTranslation } from 'react-i18next';

const MenuQRModal = ({ isOpen, onClose, qrCodeData, menuUrl }) => {
    const { t } = useTranslation('settings');

    if (!isOpen || !qrCodeData || !menuUrl) return null;

    const handleDownload = () => {
        const link = document.createElement('a');
        link.href = qrCodeData;
        link.download = 'restaurant-menu-qr.png';
        document.body.appendChild(link);
        link.click();
        link.remove();
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
                className="absolute inset-0 bg-black/40 backdrop-blur-sm"
                onClick={onClose}
            ></div>
            
            <div className="relative bg-white rounded-[24px] shadow-xl w-full max-w-md p-8 text-center animate-in fade-in zoom-in duration-200">
                <button
                    type="button"
                    onClick={onClose}
                    aria-label={t('menuItems.closeQr')}
                    className="absolute top-5 right-5 text-black hover:opacity-70 transition-opacity"
                >
                    <FiX className="w-6 h-6" />
                </button>

                <h3 className="text-[#22C55E] text-2xl font-semibold mb-3">
                    {t('menuItems.qrCreatedTitle')}
                </h3>
                
                <p className="text-black/70 text-[15px] mb-8 px-4 leading-relaxed">
                    {t('menuItems.qrShareDescription')}
                </p>
                
                <div className="flex justify-center mb-8">
                    <img
                        src={qrCodeData}
                        alt={t('menuItems.qrCodeAlt')}
                        width="220"
                        height="220"
                        className="object-contain"
                    />
                </div>
                
                <div className="flex flex-col sm:flex-row justify-center gap-3">
                    <button
                        type="button"
                    onClick={handleDownload}
                        className="bg-gradient-to-r from-[#6A1B9A] to-[#D32F2F] text-white px-8 py-3 rounded-full text-base font-medium hover:opacity-90 transition-opacity shadow-md"
                    >
                        {t('menuItems.downloadQrCode')}
                    </button>
                    <a
                        href={menuUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-2 rounded-full border border-purple-200 bg-white px-8 py-3 text-base font-medium text-purple-800 hover:bg-purple-50"
                    >
                        <FiExternalLink aria-hidden="true" />
                        {t('menuItems.viewMenu')}
                    </a>
                </div>
            </div>
        </div>
    );
};

export default MenuQRModal;
