import React from 'react';
import { useTranslation } from 'react-i18next';
import { FaCreditCard } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useActiveSubscription, useToggleAutoRenew } from '../../hooks/queries/usePlan';
import useAuthStore from '../../store/authStore';
import { isSavedPaymentMethodRequired } from '../../utils/subscriptionErrors';

const MyProfile = () => {
  const { t, i18n } = useTranslation('profile');
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const toggleAutoRenewMutation = useToggleAutoRenew();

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
        {t('title')}
      </h1>

      {/* Content Container */}
      <div className="flex justify-center">
        <div className="w-full max-w-[440px]">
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
                        type="button"
                        onClick={() => navigate('/forget', { state: { email: profileData.email } })}
                        aria-label={t('resetPassword')}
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
        </div>
      </div>

    </div>
  );
};

export default MyProfile;
