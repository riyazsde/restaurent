import React, { useEffect, useRef, useState, useMemo } from "react";
import { useTranslation } from 'react-i18next';
// import { FaCheckCircle } from "react-icons/fa";
// import { MdMoreVert } from "react-icons/md";
import { FaCheck } from "react-icons/fa";
import { FaPlus, FaMinus } from 'react-icons/fa';
import { toast } from 'react-toastify';
import cancel from '../assets/cancel.svg'
import vectors from '../assets/vectors.svg'
import { BsThreeDotsVertical } from "react-icons/bs";
import herocoins from '../assets/herocoins.svg'
import { HiOutlineDocumentText } from "react-icons/hi";
import { FaPrint, FaTimes, FaInfo, FaMoneyBill } from "react-icons/fa";
import { IoCheckmarkCircle } from 'react-icons/io5';
import refresh from '../assets/refresh.svg'
import cancel2 from '../assets/cancel2.svg'
import { formatCurrency } from '../../utils/currencyUtils';
import {
    useOrders,
    useUpdateOrderStatus,
    useUpdateOrderItemStatus
} from '../../hooks/queries/useOrders';
import { usePaymentOptions } from '../../hooks/queries/usePos';
import { useSearchStore } from '../../store/searchStore';
import posService from '../../services/posService';
import { getOrderStatusKey, getPaymentStatusKey } from '../../utils/orderStatus';
import {
    getOrderTotalsCorrection,
    isStoredOrderSubtotalConsistent,
    isStoredOrderTotalConsistent,
    resolveOrderSubtotal,
    resolveOrderTotal
} from './orderTotals';
import {
    extractOrder,
    isPaymentVerified
} from '../FloorPlan/floorPlanPayment';
import { getOrderTitle } from '../../utils/orderTitle';
import { filterOrders } from './orderFilters';
import PosCheckoutModal from '../POS/modals/PosCheckoutModal';

export const OrderCard = ({ order, onRefresh, paymentOptions }) => {
    const { t } = useTranslation('orders');
    const [open, setOpen] = useState(false);
    const menuRef = useRef();
    const [showModal2, setShowModal2] = useState(false);
    const [showCancel, setCancel] = useState(false);
    const [showComplete, setComplete] = useState(false);
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [showSuccessModal2, setShowSuccessModal2] = useState(false);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [updatingOrderStatus, setUpdatingOrderStatus] = useState(false);
    const [updatingItemIndex, setUpdatingItemIndex] = useState(null);
    const [downloadingBill, setDownloadingBill] = useState(false);
    const updateOrderStatusMutation = useUpdateOrderStatus();
    const updateOrderItemStatusMutation = useUpdateOrderItemStatus();

    const handleDownloadBill = async () => {
        const orderId = order?.POS_Order_id ?? order?.id ?? order?.Order_id;
        if (!orderId) {
            toast.error(t('messages.billDownloadError'));
            return;
        }

        setDownloadingBill(true);
        try {
            const totalsCorrection = getOrderTotalsCorrection(order);
            if (totalsCorrection) {
                const updateResponse = await posService.updateOrder({
                    id: orderId,
                    ...totalsCorrection
                });
                if (!updateResponse || updateResponse.success === false) {
                    throw new Error(updateResponse?.message || t('messages.orderTotalSyncError'));
                }

                const refreshedOrder = extractOrder(await posService.getOrderById(orderId));
                if (
                    !isStoredOrderSubtotalConsistent(refreshedOrder, totalsCorrection.SubTotal)
                    || !isStoredOrderTotalConsistent(refreshedOrder, totalsCorrection.Total)
                ) {
                    throw new Error(t('messages.orderTotalSyncError'));
                }
            }

            const pdfBlob = await posService.getOrderPdf(orderId);
            if (!(pdfBlob instanceof Blob) || pdfBlob.size === 0) {
                throw new Error('The order PDF response was empty or invalid.');
            }

            const pdfUrl = URL.createObjectURL(pdfBlob);
            const downloadLink = document.createElement('a');
            downloadLink.href = pdfUrl;
            downloadLink.download = `order-${orderId}.pdf`;
            document.body.appendChild(downloadLink);
            downloadLink.click();
            downloadLink.remove();
            window.setTimeout(() => URL.revokeObjectURL(pdfUrl), 60_000);
            setOpen(false);
            setShowModal2(false);
        } catch (error) {
            console.error('Failed to download order PDF:', error);
            toast.error(error?.message || t('messages.billDownloadError'));
        } finally {
            setDownloadingBill(false);
        }
    };

    // Get real data from order object
    const orderItemsList = order?.items || [];
    const orderNumber = order?.POS_Order_id ?? order?.Order_id ?? order?.id ?? '';
    const mapOrderItems = (list) =>
        (list || []).map(item => ({
            name: item.Item?.item_name || item.Item?.['item-name'] || `Item ${item.item_id}`,
            quantity: item.item_Quentry || 1,
            price: item.Item?.['item-price'] || item.Item?.prices || (item.Addon?.prices || 0) + (item.Variant?.prices || 0),
            addon: item.Addon?.Addons || '',
            variant: item.Variant?.Variants || '',
            item_status: item.item_status || 'Preparing',
            item_id: item.item_id,
            item_size: item.item_size || 'Medium'
        }));

    const [items, setItems] = useState(() => mapOrderItems(orderItemsList));
    const [localPaid, setLocalPaid] = useState(false);
    const isOrderPaid = localPaid || isPaymentVerified(order);

    useEffect(() => {
        setItems(mapOrderItems(order?.items || []));
    }, [order?.items]);

    // Handle item deletion (change status to Cancelled)
    const handleDeleteItem = async (index) => {
        const item = items[index];
        setUpdatingItemIndex(index);

        try {
            const orderId = order?.POS_Order_id ?? order?.id ?? order?.Order_id;
            const updateData = {
                id: orderId,
                item_id: item.item_id,
                item_status: 'Cancelled',
                item_size: item.item_size
            };

            const response = await updateOrderItemStatusMutation.mutateAsync(updateData);

            if (response && response.success !== false) {
                // Update local state
                setItems(prev => prev.map((itm, i) =>
                    i === index ? { ...itm, item_status: 'Cancelled' } : itm
                ));
                toast.success(t('messages.itemCancelled'));
                setShowDeleteModal(true);
                setTimeout(() => {
                    setShowDeleteModal(false);
                }, 1500);
            }
        } catch (error) {
            console.error('Error cancelling item:', error);
            toast.error(t('messages.itemCancelError'));
        } finally {
            setUpdatingItemIndex(null);
            setOpenIndex(null);
        }
    };

    // Handle order status update
    const handleOrderStatusUpdate = async (newStatus) => {
        setUpdatingOrderStatus(true);

        try {
            const orderId = order?.POS_Order_id ?? order?.id ?? order?.Order_id;
            const updateData = {
                id: orderId,
                Order_Status: newStatus
            };

            const response = await updateOrderStatusMutation.mutateAsync(updateData);

            if (response && response.success !== false) {
                if (newStatus === 'Completed' || newStatus === 'Served') {
                    setItems(prev => prev.map(itm =>
                        itm.item_status === 'Cancelled' ? itm : { ...itm, item_status: 'Served' }
                    ));
                }
                toast.success(t('messages.orderUpdated', { status: newStatus.toLowerCase() }));

                // Close modals and dropdown
                setOpen(false);
                setCancel(false);
                setComplete(false);

                // Refresh orders list
                if (onRefresh) {
                    await onRefresh();
                }
            }
        } catch (error) {
            console.error('Error updating order status:', error);
            toast.error(t('messages.orderUpdateError'));
        } finally {
            setUpdatingOrderStatus(false);
        }
    };

    const handleCheckoutPaymentSuccess = async () => {
        setLocalPaid(true);
        setShowPaymentModal(false);
        setShowSuccessModal2(true);
        setOpen(false);
        if (onRefresh) await onRefresh();
    };

    const updateQty = (index, change) => {
        setItems(prev =>
            prev.map((item, i) =>
                i === index
                    ? { ...item, quantity: Math.max(1, item.quantity + change) }
                    : item
            )
        );
    };

    const total = resolveOrderTotal(order);
    const tax = order?.Tax || 0;
    const subtotal = resolveOrderSubtotal(order);
    useEffect(() => {
        const handler = (e) => {
            if (menuRef.current && !menuRef.current.contains(e.target)) {
                setOpen(false);
            }
        };
        document.addEventListener("mousedown", handler);
        return () => document.removeEventListener("mousedown", handler);
    }, []);
    const [openIndex, setOpenIndex] = useState(null);
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (!e.target.closest(".dropdown")) {
                setOpenIndex(null);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    // Get order data
    const orderTax = order?.Tax || 0;
    const orderSubTotal = order?.SubTotal || 0;
    const orderToken = order?.POS_Order_id || 'N/A';
    const orderTime = order?.CreateAt ? new Date(order.CreateAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : 'N/A';
    const getStatusLabel = (status) => {
        return t(`status.${getOrderStatusKey(status || 'Preparing')}`);
    };

    return (
        <div className="bg-white shadow-md rounded-xl p-4 w-full border border-[#000000]">
            {/* Header */}
            <div className="py-3 flex justify-between items-start">
                <div style={{ fontFamily: "Poppins" }} className="flex items-center gap-2">
                    <div className="bg-[#f0e6f6] p-1 rounded-full">
                        <img src={vectors} alt="vectors" />
                    </div>
                    <h3 className="font-semibold text-[22px]">{getOrderTitle(order)}</h3>
                </div>

                {/* Dropdown */}
                <div className="relative text-end mt-2" ref={menuRef}>
                    <button
                        type="button"
                        aria-label={t('actions.moreOrderActions', { order: orderNumber })}
                        aria-expanded={open}
                        onClick={() => setOpen(!open)}
                    >
                        <BsThreeDotsVertical aria-hidden="true" className="text-gray-500 text-sm" />
                    </button>

                    {open && (
                        <div style={{ fontFamily: 'Manrope' }} className="absolute right-0  top-6 w-48 bg-white rounded-xl shadow-xl p-3 z-50">
                            <ul className="space-y-2 text-sm">
                                <li onClick={() => setShowModal2(true)}

                                    className="flex font-medium items-center gap-2 cursor-pointer hover:bg-gray-100 px-2 py-1 rounded">
                                    <FaPrint className="text-black text-xs" />
                                    <span>{t('actions.printBill')}</span>
                                </li>
                                {showModal2 && (
                                    <div className="fixed inset-0 bg-black bg-opacity-40 flex justify-center items-center z-50">
                                        <div className="bg-white rounded-2xl p-6 w-[90%] max-w-md relative shadow-lg">
                                            {/* Close */}
                                            <div className="flex justify-between items-start mb-6">
                                                <div style={{ fontFamily: 'Manrope' }} className="text-start">
                                                    <h2 className="text-[28px] font-semibold">{t('modals.yourOrder')}</h2>
                                                    <p className="text-[20px] pt-2 text-[#C71585] font-medium bg-gradient-to-b from-[#6A1B9A] to-[#D32F2F] bg-clip-text text-transparent">{t('modals.checkSummary')}</p>
                                                </div>
                                                <button
                                                    type="button"
                                                    aria-label={t('actions.closeOrderSummary', { order: orderNumber })}
                                                    onClick={() => setShowModal2(false)}
                                                    className="text-2xl font-bold text-gray-700"
                                                >
                                                    &times;
                                                </button>
                                            </div>


                                            {/* Order Items */}
                                            <div className="space-y-5  mb-6">
                                                {items.map((item, index) => (
                                                    <div key={index} className="flex justify-between border-b border-[#D32F2F] pb-2 items-center">
                                                        <p className="text-sm text-start font-medium w-[45%]">{item.name}</p>

                                                        <div className="flex items-center gap-2">
                                                            <button style={{ background: 'linear-gradient(180deg, #6A1B9A 0%, #D32F2F 100%)' }}
                                                                type="button"
                                                                aria-label={t('actions.decreaseItemQuantity', { item: item.name, order: orderNumber })}
                                                                onClick={() => updateQty(index, -1)}
                                                                className="w-6 h-6 flex items-center justify-center text-white rounded"
                                                            >
                                                                <FaMinus className="text-xs" />
                                                            </button>
                                                            <span className="text-sm font-medium">{item.quantity}</span>
                                                            <button style={{ background: 'linear-gradient(180deg, #6A1B9A 0%, #D32F2F 100%)' }}
                                                                type="button"
                                                                aria-label={t('actions.increaseItemQuantity', { item: item.name, order: orderNumber })}
                                                                onClick={() => updateQty(index, 1)}
                                                                className="w-6 h-6 flex items-center justify-center text-white rounded"
                                                            >
                                                                <FaPlus className="text-xs" />
                                                            </button>
                                                        </div>

                                                        <p className="text-sm font-medium text-right w-[20%]">{formatCurrency(item.price * item.quantity)}</p>
                                                    </div>
                                                ))}
                                            </div>

                                            {/* Totals */}
                                            <div className="text-sm font-medium space-y-2">
                                                <div className="flex justify-between  border-b border-[#D32F2F] pb-2  pt-3">
                                                    <span>{t('modals.itemsNetTotal')}</span>
                                                    <span>{formatCurrency(subtotal)}</span>
                                                </div>
                                                <div className="flex justify-between  border-b border-[#D32F2F] pb-2">
                                                    <span>{t('modals.taxes')}</span>
                                                    <span>{formatCurrency(tax)}</span>
                                                </div>
                                                <div className="flex justify-between  border-b border-[#D32F2F] pb-2  pt-2 font-bold text-black">
                                                    <span>{t('modals.total')}</span>
                                                    <span>{formatCurrency(total)}</span>
                                                </div>
                                            </div>

                                            {/* CTA Button */}
                                            <button
                                                onClick={handleDownloadBill}
                                                disabled={downloadingBill}
                                                style={{ background: 'linear-gradient(180deg, #6A1B9A 0%, #D32F2F 100%)' }}
                                                className="w-full mt-6 py-3 text-white font-medium rounded-lg text-[20px] hover:opacity-90 transition disabled:opacity-60 disabled:cursor-wait"
                                            >
                                                {downloadingBill ? t('actions.downloadingBill') : t('actions.printBill')}
                                            </button>
                                        </div>
                                    </div>
                                )}
                                <li onClick={() => setCancel(true)} className="flex font-medium items-center gap-2 text-red-500 cursor-pointer hover:bg-red-50 px-2 py-1 rounded">
                                    <FaTimes className="text-xs" />
                                    <span>{t('actions.cancel')}</span>
                                </li>
                                {showCancel && (
                                    <>
                                        <div
                                            className="fixed inset-0 bg-black bg-opacity-40 z-40"
                                            onClick={() => !updatingOrderStatus && setCancel(false)}
                                        />
                                        <div style={{ fontFamily: 'Poppins' }} className="fixed z-50 inset-0 flex items-center justify-center px-4">
                                            <div className="bg-white max-w-md w-full p-6 rounded-2xl text-center shadow-lg">
                                                <div className="flex justify-center mb-4">
                                                    <img src={cancel} alt="cancel" />
                                                </div>
                                                <h3 className="text-[24px] pt-2 font-bold text-[#C51800] mb-2">
                                                    {t('modals.cancelOrder')}
                                                </h3>
                                                <p className="text-[24px] pt-3 font-bold text-black mb-6">
                                                    {t('modals.irreversibleProcess')}
                                                </p>
                                                <button
                                                    className="bg-[#C51800] text-white px-8 py-3 mt-4 rounded-md disabled:opacity-50 disabled:cursor-not-allowed"
                                                    disabled={updatingOrderStatus}
                                                    onClick={() => handleOrderStatusUpdate('Cancelled')}
                                                >
                                                    {updatingOrderStatus ? t('actions.cancelling') : t('actions.continue')}
                                                </button>
                                            </div>
                                        </div>
                                    </>
                                )}
                                <li onClick={() => setComplete(true)} className="flex font-medium items-center gap-2 text-green-600 cursor-pointer hover:bg-green-50 px-2 py-1 rounded">
                                    <FaCheck className="text-xs" />
                                    <span>{t('actions.complete')}</span>
                                </li>
                                {showComplete && (
                                    <>
                                        <div
                                            className="fixed inset-0 bg-black bg-opacity-40 z-40"
                                            onClick={() => !updatingOrderStatus && setComplete(false)}
                                        />
                                        <div style={{ fontFamily: 'Poppins' }} className="fixed z-50 inset-0 flex items-center justify-center px-4">
                                            <div className="bg-white max-w-md w-full p-6 rounded-2xl text-center shadow-lg">
                                                <div className="flex justify-center mb-4">
                                                    <IoCheckmarkCircle className="text-green-500 text-6xl" />
                                                </div>
                                                <h3 className="text-[24px] font-semibold text-green-600 mb-2">
                                                    {t('modals.completeOrder')}
                                                </h3>
                                                <p className="text-[16px] text-black mb-6 pt-3">
                                                    {t('modals.markAsServed')}
                                                </p>
                                                <button
                                                    className="bg-green-500 text-white px-8 py-3 mt-4 rounded-md hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed"
                                                    disabled={updatingOrderStatus}
                                                    onClick={() => handleOrderStatusUpdate('Completed')}
                                                >
                                                    {updatingOrderStatus ? t('actions.completing') : t('actions.continue')}
                                                </button>
                                            </div>
                                        </div>
                                    </>
                                )}
                                {!isOrderPaid && (
                                    <li onClick={() => setShowPaymentModal(true)}
                                        className="flex font-medium items-center gap-2 text-green-800 cursor-pointer hover:bg-green-100 px-2 py-1 rounded">
                                        <FaMoneyBill className="text-xs" />
                                        <span>{t('actions.payAndComplete')}</span>
                                    </li>
                                )}
                                {showPaymentModal && !isOrderPaid && (
                                    <PosCheckoutModal
                                        isOpen
                                        onClose={() => setShowPaymentModal(false)}
                                        orderId={order?.POS_Order_id ?? order?.id ?? order?.Order_id}
                                        orderTotal={total}
                                        customer={order?.Customer || order?.customer || null}
                                        tableName={
                                            order?.Table?.['Table-name']
                                            || order?.Table?.table_name
                                            || order?.Table_name
                                            || ''
                                        }
                                        paymentOptions={paymentOptions || []}
                                        onPaymentSuccess={handleCheckoutPaymentSuccess}
                                    />
                                )}
                                {showSuccessModal2 && (
                                    <>
                                        <div className="fixed inset-0 bg-black bg-opacity-40 z-40" />
                                        <div className="fixed z-50 inset-0 flex items-center justify-center px-4">
                                            <div className="bg-white max-w-md w-full p-6 rounded-2xl text-center shadow-lg">
                                                <div className="flex justify-center mb-4">
                                                    <IoCheckmarkCircle className="text-green-500 mb-2 text-6xl" />
                                                </div>
                                                <h3 className="text-[24px] font-semibold text-green-600 mb-4">
                                                    {t('modals.paymentDone')}
                                                </h3>
                                                <p className="text-[16px] text-black mb-6">
                                                    {t('modals.dishCreated')}
                                                </p>
                                                <button
                                                    onClick={() => {
                                                        setShowSuccessModal2(false);

                                                    }}
                                                >
                                                    {t('actions.continue')}
                                                </button>
                                            </div>
                                        </div>
                                    </>
                                )}

                            </ul>
                        </div>
                    )}
                </div>
            </div>

            {/* Order Number & Status */}
            <div
                style={{
                    background:
                        "linear-gradient(180deg, rgba(106, 27, 154, 0.1) 0%, rgba(211, 47, 47, 0.1) 100%)",
                }}
                className="mx-2 rounded-xl px-4 py-3 mb-4"
            >
                <div style={{ fontFamily: "Poppins" }} className="py-3 flex flex-wrap justify-between items-start gap-3">
                    {(() => {
                        const allItemsServed = items.length > 0 && items.every(it => it.item_status === 'Served');
                        const effectiveOrderStatus = allItemsServed && (!order?.Order_Status || order?.Order_Status === 'Preparing' || order?.Order_Status === 'Ready')
                            ? 'Served'
                            : (order?.Order_Status || 'Preparing');
                        const isOrderFinished = effectiveOrderStatus === 'Served' || effectiveOrderStatus === 'Completed';
                        const rawPayStatus = order?.payment_status
                            ?? order?.paymentStatus
                            ?? order?.Payment_Status
                            ?? order?.PaymentStatus;
                        const effectivePayStatus = isOrderPaid
                            ? (rawPayStatus && ['Completed', 'Paid', 'Success'].includes(rawPayStatus) ? rawPayStatus : 'Completed')
                            : effectiveOrderStatus === 'Cancelled'
                                ? 'Cancelled'
                                : (rawPayStatus || 'Pending');

                        return (
                            <>
                                <div className="flex items-center gap-2">
                                    <h3 className="font-semibold text-[16px] bg-gradient-to-b from-[#6A1B9A] to-[#D32F2F] bg-clip-text text-transparent">
                                        Order #{orderToken}
                                    </h3>
                                    <span className={`text-[12px] font-medium px-2 py-1 rounded ${isOrderFinished ? 'bg-green-100 text-green-700' :
                                            effectiveOrderStatus === 'Cancelled' ? 'bg-red-100 text-red-700' :
                                                'bg-yellow-100 text-yellow-700'
                                        }`}>
                                        {isOrderFinished && effectiveOrderStatus === 'Served'
                                            ? t('status.served')
                                            : getStatusLabel(effectiveOrderStatus)}
                                    </span>
                                </div>
                                <div className="text-end">
                                    <p className="text-[12px] text-gray-600">{orderTime}</p>
                                    <p className={`text-[12px] flex items-center justify-end gap-1 ${effectivePayStatus === "Pending"
                                            ? "text-yellow-600"
                                            : effectivePayStatus === "Completed" || effectivePayStatus === "Paid" || effectivePayStatus === "Success" || effectivePayStatus === "Served"
                                                ? "text-green-600"
                                                : effectivePayStatus === "Failed" || effectivePayStatus === "Cancelled"
                                                    ? "text-red-600"
                                                    : effectivePayStatus === "Processing"
                                                        ? "text-blue-600"
                                                        : "text-gray-600"
                                        } text-[10px] font-medium`}>
                                        <img src={herocoins} alt="coin" className="w-3 h-3" />
                                        {t(`payment.${getPaymentStatusKey(effectivePayStatus)}`)}
                                    </p>
                                </div>
                            </>
                        );
                    })()}
                </div>

                {/* Order Items */}
                <ul style={{ fontFamily: "Poppins" }} className="space-y-3">
                    {items.map((item, index) => {
                        const itemStatus = item.item_status || 'Preparing';
                        const isUpdating = updatingItemIndex === index;

                        return (
                            <li key={index} className="grid grid-cols-[minmax(0,1fr)_minmax(5rem,7rem)] items-start gap-x-3 hover:bg-gray-50 p-2 rounded-lg transition-colors">
                                <div className="flex min-w-0 items-start gap-2">
                                    {itemStatus === 'Served' ? (
                                        <FaCheck className="text-green-600 text-xs mt-1 flex-shrink-0" />
                                    ) : itemStatus === 'Cancelled' ? (
                                        <FaTimes className="text-red-600 text-xs mt-1 flex-shrink-0" />
                                    ) : (
                                        <div className="w-3 h-3 mt-1 flex-shrink-0 rounded-full border-2 border-yellow-500" />
                                    )}
                                    <div className="flex-1 min-w-0">
                                        <div className="text-[14px] text-gray-800 break-words [overflow-wrap:anywhere]">
                                            <span className={itemStatus === 'Cancelled' ? 'line-through text-gray-400' : ''}>
                                                {item.name}
                                            </span>
                                            <span className={`inline-block whitespace-nowrap font-medium ml-1 ${itemStatus === 'Cancelled' ? 'text-gray-400' : ''}`}>
                                                x{item.quantity}
                                            </span>
                                        </div>
                                        {item.addon && (
                                            <div className="text-[11px] text-gray-500 mt-0.5">
                                                + {item.addon.toLowerCase()}
                                            </div>
                                        )}
                                        {item.variant && (
                                            <div className="text-[11px] text-gray-500 mt-0.5">
                                                {item.variant.toLowerCase()}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div className="relative dropdown flex min-w-0 items-start justify-end gap-1">
                                    <span className={`inline-flex min-w-0 max-w-full flex-1 justify-end rounded-full px-2 py-1 text-right text-[12px] leading-tight font-medium whitespace-normal break-words [overflow-wrap:anywhere] ${itemStatus === 'Served' ? 'bg-green-100 text-green-700' :
                                            itemStatus === 'Cancelled' ? 'bg-red-100 text-red-700' :
                                                'bg-yellow-100 text-yellow-700'
                                        }`}>
                                        {getStatusLabel(itemStatus)}
                                    </span>

                                    {itemStatus !== 'Cancelled' && (
                                        <button
                                            type="button"
                                            aria-label={t('actions.moreItemActions', { item: item.name, order: orderNumber })}
                                            aria-expanded={openIndex === index}
                                            onClick={() =>
                                                setOpenIndex(openIndex === index ? null : index)
                                            }
                                            className="text-gray-500 hover:text-gray-700"
                                        >
                                            <BsThreeDotsVertical aria-hidden="true" className="text-sm" />
                                        </button>
                                    )}

                                    {openIndex === index && (
                                        <div className="absolute right-0 z-10 mt-6 w-40 bg-white rounded-lg shadow-lg ring-1 ring-black/10">
                                            <button
                                                type="button"
                                                aria-label={t('actions.deleteItemNamed', { item: item.name, order: orderNumber })}
                                                className={`flex items-center gap-2 px-4 py-2 text-red-600 hover:bg-gray-100 ${isUpdating ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                                                    }`}
                                                onClick={() => !isUpdating && handleDeleteItem(index)}
                                                disabled={isUpdating}
                                            >
                                                {isUpdating ? (
                                                    <>
                                                        <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                        </svg>
                                                        <span className="text-sm font-medium">{t('actions.cancelling')}</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <FaTimes size={14} className="text-red-500" />
                                                        <span className="text-sm font-medium">{t('actions.deleteItem')}</span>
                                                    </>
                                                )}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </li>
                        );
                    })}

                </ul>

                {showDeleteModal && (
                    <div className="fixed inset-0 bg-black/20 z-50 flex justify-center items-center">
                        <div className="bg-white p-8 rounded-xl shadow-xl max-w-md w-full text-center">
                            <h2 style={{ fontFamily: 'Manrope' }} className="text-[22px] font-semibold mb-2">{t('modals.itemDeleted')}</h2>
                            <p style={{ fontFamily: 'Poppins' }} className="text-[14px] text-black mb-4">
                                {t('modals.foodPreparing')}
                            </p>
                            <div className="flex justify-center">
                                <div className=" rounded-full flex items-center justify-center ">
                                    <img src={cancel2} alt="cancel" />
                                </div>
                            </div>

                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

const Orders = () => {
    const { t } = useTranslation('orders');
    const [showLoadedMessage, setShowLoadedMessage] = useState(false);
    const [dateFilter, setDateFilter] = useState('today');
    const [statusFilter, setStatusFilter] = useState('all');
    const { data: orders = [], isLoading, refetch: fetchOrders } = useOrders();
    const { data: paymentOptions = [] } = usePaymentOptions();
    const { searchQuery, setSearchPlaceholder } = useSearchStore();

    useEffect(() => {
        setSearchPlaceholder(t('searchPlaceholder', 'Search by order #, customer, or table...'));
        return () => setSearchPlaceholder('');
    }, [setSearchPlaceholder, t]);

    const filteredOrders = useMemo(() => filterOrders({
        orders,
        searchQuery,
        dateFilter,
        statusFilter
    }), [orders, searchQuery, dateFilter, statusFilter]);

    const handleRefresh = async () => {
        await fetchOrders();
        // Show "Orders Loaded"
        setShowLoadedMessage(true);

        // Hide after 2 seconds
        setTimeout(() => {
            setShowLoadedMessage(false);
        }, 2000);
    };

    const formatDate = (dateString) => {
        if (!dateString) return 'N/A';
        const date = new Date(dateString);
        return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    };

    return (
        <div className="p-6">
            {/* Header */}
            <div className="mb-6 flex flex-wrap items-center gap-4 md:gap-6">
                <h2 style={{ fontFamily: 'Poppins' }} className="hidden md:block text-[32px] font-bold">{t('title')}</h2>
                <button onClick={handleRefresh} style={{
                    background: 'linear-gradient(180deg, rgba(106, 27, 154, 0.1) 0%, rgba(211, 47, 47, 0.1) 100%)', fontFamily: 'Manrope'
                }} className="w-[147px] border border-[#D32F2F] text-[16px] rounded-lg px-4 py-2 flex justify-between items-center text-left cursor-pointer">
                    <span className="flex items-center gap-2"> <img src={refresh} className="w-6 h-6" alt="refresh" />{t('refresh')} </span>
                </button>

                {showLoadedMessage && (
                    <div
                        style={{
                            fontFamily: 'Manrope',
                            background: 'linear-gradient(180deg, rgba(106, 27, 154, 0.1) 0%, rgba(211, 47, 47, 0.1) 100%)',
                        }}
                        className="w-[190px] border border-[#D32F2F] text-[16px] rounded-lg px-4 py-2 flex justify-between items-center"
                    >
                        <span className="flex items-center gap-2 text-green-800">
                            <span className="text-[16px]">                                                    <IoCheckmarkCircle className="text-green-500  text-xl" />
                            </span>
                            {t('ordersLoaded')}
                        </span>
                    </div>
                )}
                <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                        <span>{t('filters.dateLabel', 'Date')}</span>
                        <select
                            aria-label={t('filters.dateLabel', 'Date')}
                            value={dateFilter}
                            onChange={(event) => setDateFilter(event.target.value)}
                            className="rounded-lg border border-[#E5D8E5] bg-white px-3 py-2 text-sm text-slate-800 shadow-sm outline-none transition focus:border-[#9E2880]"
                        >
                            <option value="today">{t('filters.today', 'Today')}</option>
                            <option value="yesterday">{t('filters.yesterday', 'Yesterday')}</option>
                            <option value="thisWeek">{t('filters.thisWeek', 'This week')}</option>
                            <option value="all">{t('filters.allDates', 'All dates')}</option>
                        </select>
                    </label>
                    <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                        <span>{t('filters.statusLabel', 'Orders')}</span>
                        <select
                            aria-label={t('filters.statusLabel', 'Orders')}
                            value={statusFilter}
                            onChange={(event) => setStatusFilter(event.target.value)}
                            className="rounded-lg border border-[#E5D8E5] bg-white px-3 py-2 text-sm text-slate-800 shadow-sm outline-none transition focus:border-[#9E2880]"
                        >
                            <option value="all">{t('filters.allOrders', 'All Orders')}</option>
                            <option value="preparing">{t('filters.preparing', 'Preparing')}</option>
                            <option value="ready">{t('filters.ready', 'Ready')}</option>
                            <option value="served">{t('filters.served', 'Served')}</option>
                            <option value="completed">{t('filters.completed', 'Completed')}</option>
                            <option value="cancelled">{t('filters.cancelled', 'Cancelled')}</option>
                        </select>
                    </label>
                </div>
            </div>

            {/* Loading State */}
            {isLoading && (
                <div className="grid grid-cols-fluid gap-6">
                    {Array.from({ length: 8 }).map((_, idx) => (
                        <div key={idx} className="bg-white shadow-md rounded-xl p-4 w-full border border-gray-200 animate-pulse">
                            {/* Header Skeleton */}
                            <div className="py-3 flex justify-between items-start">
                                <div className="flex items-center gap-2">
                                    <div className="bg-gray-200 rounded-full w-8 h-8"></div>
                                    <div className="bg-gray-200 h-6 w-32 md:w-48 rounded"></div>
                                </div>
                                <div className="bg-gray-200 w-4 h-4 rounded"></div>
                            </div>

                            {/* Order Number & Status Skeleton */}
                            <div className="mx-2 rounded-xl px-4 py-3 mb-4 bg-gray-50 mt-2">
                                <div className="py-3 flex justify-between items-start">
                                    <div className="bg-gray-200 h-5 w-24 rounded"></div>
                                    <div className="flex flex-col items-end gap-2">
                                        <div className="bg-gray-200 h-3 w-12 rounded"></div>
                                        <div className="bg-gray-200 h-3 w-16 rounded"></div>
                                    </div>
                                </div>

                                {/* Order Items list Skeleton */}
                                <ul className="space-y-4 mt-2 mb-2">
                                    {[1, 2, 3].map((itemIdx) => (
                                        <li key={itemIdx} className="flex justify-between items-center px-2">
                                            <div className="flex items-center gap-3 w-full">
                                                <div className="w-3 h-3 rounded-full bg-gray-200 flex-shrink-0"></div>
                                                <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                                            </div>
                                            <div className="h-4 bg-gray-200 rounded w-16 flex-shrink-0 ml-4"></div>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Grid */}
            {!isLoading && (
                <div className="grid grid-cols-fluid gap-6">
                    {filteredOrders.length > 0 ? (
                        filteredOrders.map((order) => (
                            <OrderCard
                                key={order._id || order.POS_Order_id || order.id || order.Order_id}
                                order={order}
                                onRefresh={fetchOrders}
                                paymentOptions={paymentOptions}
                            />
                        ))
                    ) : filteredOrders.length === 0 && orders.length > 0 ? (
                        <div className="col-span-full text-center py-12 text-gray-500">
                            {t('noOrdersMatch', 'No orders match the selected filters')}
                        </div>
                    ) : (
                        <div className="col-span-full text-center py-12 text-gray-500">
                            {t('noOrders')}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default Orders;
