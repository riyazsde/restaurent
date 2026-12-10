import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FaCreditCard } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useChangePassword } from '../../hooks/queries/useAuth';
import { useActiveSubscription, useToggleAutoRenew } from '../../hooks/queries/usePlan';
import useAuthStore from '../../store/authStore';
import { isSavedPaymentMethodRequired } from '../../utils/subscriptionErrors';

const MyProfile = () => {
  const { t, i18n } = useTranslation('profile');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const changePasswordMutation = useChangePassword();
  const toggleAutoRenewMutation = useToggleAutoRenew();

  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  // Fetch real subscription data from backend via TanStack Query hook
  const { data: subData, isLoading: isSubscriptionLoading, isError: isSubscriptionError } = useActiveSubscription();
  const autoRenewEnabled = subData?.autoRenew === true;

  const handleToggleAutoRenew = async () => {
    const nextAutoRenew = !autoRenewEnabled;
    try {
      const response = await toggleAutoRenewMutation.mutateAsync({ autoRenew: nextAutoRenew });
      const result = response?.data || response;
      if (result?.success === false) {
        throw new Error(result.message || t('subscription.autoRenewError'));
      }
      toast.success(t(nextAutoRenew ? 'subscription.autoRenewEnabled' : 'subscription.autoRenewDisabled'));
    } catch (err) {
      toast.error(isSavedPaymentMethodRequired(err)
        ? t('subscription.savedCardRequired')
        : err.message || t('subscription.autoRenewError'));
    }
  };

  // Profile data from auth store
  const profileData = {
    businessName: user?.Name || 'User',
    email: user?.email || '',
    password: '••••••••',
    profileImage: user?.user_image || 'https://randomuser.me/api/portraits/women/44.jpg',
    subscription: {
      planName: subData?.plan_name || subData?.plan?.name || subData?.plan || t('subscription.notAvailable'),
      status: subData?.status || subData?.subscription_status || t('subscription.notAvailable'),
      renewsAt: subData?.end_date || subData?.expires_at || subData?.renews_at || null,
      autoRenew: autoRenewEnabled
    }
  };

  const handlePasswordChange = (e) => {
    setPasswordData({
      ...passwordData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmitPasswordChange = async () => {
    if (!passwordData.currentPassword || !passwordData.newPassword || !passwordData.confirmPassword) {
      toast.error(t('messages.fillAllFields'));
      return;
    }

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast.error(t('messages.passwordMismatch'));
      return;
    }

    if (passwordData.newPassword.length < 6) {
      toast.error(t('messages.passwordLength'));
      return;
    }

    try {
      const response = await changePasswordMutation.mutateAsync({
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword
      });

      if (response.success) {
        toast.success(t('messages.passwordChanged'));
        setPasswordData({
          currentPassword: '',
          newPassword: '',
          confirmPassword: ''
        });
        setShowResetPassword(false);
      } else {
        toast.error(response.message || t('messages.failedToChange'));
      }
    } catch (error) {
      console.error('Error changing password:', error);
      toast.error(error.message || t('messages.failedToChange'));
    }
  };

  const isLoading = changePasswordMutation.isPending;
  const isUpdatingSub = toggleAutoRenewMutation.isPending;
  const parsedRenewalDate = profileData.subscription.renewsAt
    ? new Date(profileData.subscription.renewsAt)
    : null;
  const renewalDate = parsedRenewalDate && !Number.isNaN(parsedRenewalDate.getTime())
    ? new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' }).format(parsedRenewalDate)
    : t('subscription.notAvailable');

  return (
    <div className="min-h-screen bg-white p-6 sm:p-8" style={{ fontFamily: 'Poppins' }}>
      {/* Header */}
      <h1 className="text-2xl sm:text-[32px] font-bold text-black mb-8">
        {showResetPassword ? (
          <span className="flex items-center gap-2">
            <span 
              onClick={() => setShowResetPassword(false)} 
              className="text-gray-400 hover:text-gray-700 cursor-pointer"
            >
              {t('title')}
            </span>
            <span className="text-gray-400">&gt;</span>
            <span>{t('resetPassword')}</span>
          </span>
        ) : (
          t('title')
        )}
      </h1>

      {/* Content Container */}
      <div className="flex justify-center">
        <div className="w-full max-w-[440px]">
          {!showResetPassword ? (
            <div className="flex flex-col gap-8 mx-auto">
              {/* Profile Card */}
              <div className="bg-white border border-gray-300 rounded-[24px] overflow-hidden shadow-xs">
                {/* Header with Gradient */}
                <div
                  className="h-[100px] relative w-full"
                  style={{
                    background: 'linear-gradient(90deg, #6A1B9A 0%, #D32F2F 100%)',
                  }}
                />

                {/* Overlapping Avatar */}
                <div className="relative -mt-10 mx-auto w-20 h-20 rounded-full border-4 border-white shadow-md bg-[#DA291C] overflow-hidden flex items-center justify-center z-10">
                  {profileData.profileImage && !profileData.profileImage.includes('randomuser.me') ? (
                    <img
                      src={profileData.profileImage}
                      alt="Profile"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-[#DA291C] flex items-center justify-center font-bold text-4xl text-[#FFC72C] select-none" style={{ fontFamily: 'sans-serif' }}>
                      M
                    </div>
                  )}
                </div>

                {/* Profile Details */}
                <div className="pt-4 px-6 pb-6 space-y-4 text-left">
                  {/* Business Name */}
                  <div>
                    <p className="text-sm font-normal text-gray-700 mb-1">
                      {t('businessName')}
                    </p>
                    <p className="text-[17px] font-bold text-black">
                      {profileData.businessName}
                    </p>
                  </div>

                  {/* Email */}
                  <div>
                    <p className="text-sm font-normal text-gray-700 mb-1">
                      {t('email')}
                    </p>
                    <p className="text-[17px] font-bold text-black break-all">
                      {profileData.email}
                    </p>
                  </div>

                  {/* Password */}
                  <div>
                    <p className="text-sm font-normal text-gray-700 mb-1">
                      {t('password')}
                    </p>
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-[17px] font-bold text-black tracking-wider">
                        1234567654
                      </p>
                      <button
                        onClick={() => setShowResetPassword(true)}
                        className="px-4 py-2 bg-[#F8EAEE] hover:bg-[#f0dce2] rounded-xl text-sm font-semibold text-black transition-colors whitespace-nowrap"
                      >
                        {t('resetPassword')}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Subscription Card */}
              <div className="bg-white border border-gray-300 rounded-[24px] p-6 shadow-xs">
                {/* Header */}
                <div className="flex items-center gap-3 mb-5">
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
                    style={{
                      background: 'linear-gradient(135deg, #6A1B9A 0%, #D32F2F 100%)',
                    }}
                  >
                    <FaCreditCard className="text-white text-base" />
                  </div>
                  <h2 className="text-lg font-bold text-black">
                    {t('subscription.title')}
                  </h2>
                </div>

                {/* Status */}
                <div className="mb-2">
                  <p className="text-sm font-normal text-gray-700">
                    {t('subscription.status')} <span className="font-bold text-black ml-1">{profileData.subscription.status}</span>
                  </p>
                </div>

                {/* Renews At */}
                <div className="mb-6">
                  <p className="text-sm font-normal text-gray-700">
                    {t(profileData.subscription.autoRenew ? 'subscription.renewsOn' : 'subscription.expiresOn')}
                    {' '}<span className="font-bold text-black ml-1">{renewalDate}</span>
                  </p>
                </div>

                {isSubscriptionError && (
                  <p role="alert" className="mb-4 text-sm text-red-700">{t('subscription.loadError')}</p>
                )}
                {isSubscriptionLoading && (
                  <p role="status" className="mb-4 text-sm text-gray-500">{t('subscription.loading')}</p>
                )}
                <div className="flex items-center justify-between gap-4 border-t border-gray-100 pt-5">
                  <div>
                    <p className="font-semibold text-black">{t('subscription.autoRenew')}</p>
                    <p className="mt-1 text-xs leading-relaxed text-gray-600">
                      {t(profileData.subscription.autoRenew ? 'subscription.autoRenewOnDescription' : 'subscription.autoRenewOffDescription')}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={profileData.subscription.autoRenew}
                    aria-label={t('subscription.autoRenew')}
                    onClick={handleToggleAutoRenew}
                    disabled={isUpdatingSub || isSubscriptionLoading || isSubscriptionError || !subData}
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${profileData.subscription.autoRenew ? 'bg-[#702283]' : 'bg-gray-300'}`}
                  >
                    <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${profileData.subscription.autoRenew ? 'translate-x-6' : 'translate-x-1'}`} />
                    <span className="sr-only">
                      {isUpdatingSub
                        ? t('subscription.updatingAutoRenew')
                        : t(profileData.subscription.autoRenew ? 'subscription.turnOffAutoRenew' : 'subscription.turnOnAutoRenew')}
                    </span>
                  </button>
                </div>
                <p className="mt-4 text-xs leading-relaxed text-gray-500">
                  {t('subscription.autoRenewBillingNote')}
                </p>
              </div>
            </div>
          ) : (
            /* Reset Password Form */
            <div className="bg-gradient-to-b from-[#F3EBFC] to-[#FCE7E9] rounded-2xl p-6 sm:p-8">
              <div className="space-y-5">
                {/* Email */}
                <div>
                  <label className="block text-[14px] font-medium text-gray-700 mb-2" style={{ fontFamily: 'Poppins' }}>
                    {t('form.email')}
                  </label>
                  <input
                    type="email"
                    value={profileData.email}
                    disabled
                    className="w-full px-4 py-2.5 bg-white border border-gray-300 rounded-md text-gray-500"
                    style={{ fontFamily: 'Poppins' }}
                  />
                </div>

                {/* Current Password */}
                <div>
                  <label className="block text-[14px] font-medium text-gray-700 mb-2" style={{ fontFamily: 'Poppins' }}>
                    {t('form.currentPassword')}
                  </label>
                  <input
                    type="password"
                    name="currentPassword"
                    value={passwordData.currentPassword}
                    onChange={handlePasswordChange}
                    placeholder={t('form.currentPasswordPlaceholder')}
                    className="w-full px-4 py-2.5 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                    style={{ fontFamily: 'Poppins' }}
                  />
                </div>

                {/* Create and Confirm Password */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-[14px] font-medium text-gray-700 mb-2" style={{ fontFamily: 'Poppins' }}>
                      {t('form.newPassword')}
                    </label>
                    <input
                      type="password"
                      name="newPassword"
                      value={passwordData.newPassword}
                      onChange={handlePasswordChange}
                      placeholder={t('form.newPasswordPlaceholder')}
                      className="w-full px-4 py-2.5 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                      style={{ fontFamily: 'Poppins' }}
                    />
                  </div>
                  <div>
                    <label className="block text-[14px] font-medium text-gray-700 mb-2" style={{ fontFamily: 'Poppins' }}>
                      {t('form.confirmPassword')}
                    </label>
                    <input
                      type="password"
                      name="confirmPassword"
                      value={passwordData.confirmPassword}
                      onChange={handlePasswordChange}
                      placeholder={t('form.confirmPasswordPlaceholder')}
                      className="w-full px-4 py-2.5 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                      style={{ fontFamily: 'Poppins' }}
                    />
                  </div>
                </div>

                {/* Submit Button */}
                <div className="flex justify-end gap-3 pt-4">
                  <button
                    onClick={() => {
                      setShowResetPassword(false);
                      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
                    }}
                    className="px-12 py-2.5 rounded-md border-2 border-purple-600 text-purple-600 text-[16px] font-medium hover:bg-purple-50 transition-colors"
                    style={{ fontFamily: 'Poppins' }}
                    disabled={isLoading}
                  >
                    {t('form.cancel')}
                  </button>
                  <button
                    onClick={handleSubmitPasswordChange}
                    disabled={isLoading}
                    className="px-16 py-2.5 rounded-md text-white text-[16px] font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
                    style={{
                      background: 'linear-gradient(180deg, #6A1B9A 0%, #D32F2F 100%)',
                      fontFamily: 'Poppins',
                    }}
                  >
                    {isLoading ? t('form.submitting') : t('form.submit')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

    </div>
  );
};

export default MyProfile;
