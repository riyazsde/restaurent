import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { features } from '../core/data';
import { planApi } from '../api/plan.api';
import { websiteApi } from '../api/website.api';
import { filterPublicPricingPlans } from '../utils/publicPricingPlans';
import { ModalFactory } from './factories/ModalFactory';
import PublicSiteHeader from './PublicSiteHeader';
import PublicSiteFooter from './PublicSiteFooter';

const publicPages = {
  '/features': { key: 'features', sectionId: 'feature-catalog' },
  '/subscriptions': { key: 'subscriptions', sectionId: 'plan-options' },
  '/contact-us': { key: 'contact', sectionId: 'contact-details' },
  '/how-it-works': { key: 'howItWorks', sectionId: 'how-it-works-steps' },
  '/about-us': { key: 'about', sectionId: 'about-overview' }
};

const PublicInfoPage = () => {
  const { t } = useTranslation('common');
  const location = useLocation();
  const navigate = useNavigate();
  const [activePlan, setActivePlan] = useState('bundle');
  const [modalState, setModalState] = useState({ isOpen: false, type: null, payload: {} });
  const page = publicPages[location.pathname] || publicPages['/features'];
  const pagePrefix = `publicSite.infoPages.${page.key}`;

  const {
    data: featuresData,
    isLoading: isLoadingFeatures,
    isError: isFeaturesError
  } = useQuery({
    queryKey: ['website', 'key-features', 'public'],
    queryFn: () => websiteApi.getPublicFeatures(),
    staleTime: 5 * 60 * 1000,
    enabled: page.key === 'features'
  });

  const { data: saasData, isLoading: isLoadingSaas, isError: isSaasError } = useQuery({
    queryKey: ['plans', 'saas'],
    queryFn: () => planApi.getPublicPlans('SaaS Only'),
    enabled: page.key === 'subscriptions'
  });

  const { data: bundleData, isLoading: isLoadingBundle, isError: isBundleError } = useQuery({
    queryKey: ['plans', 'bundle'],
    queryFn: () => planApi.getPublicPlans('SaaS + Hardware'),
    enabled: page.key === 'subscriptions'
  });

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname]);

  const rawFeatures = featuresData?.data?.data
    || featuresData?.data?.result
    || (Array.isArray(featuresData?.data) ? featuresData.data : []);
  const activeFeatures = (Array.isArray(rawFeatures) ? rawFeatures : [])
    .filter((feature) => feature && feature.Status !== false)
    .sort((a, b) => (Number(a.displayOrder) || 0) - (Number(b.displayOrder) || 0));
  const displayFeatures = activeFeatures.length > 0
    ? activeFeatures.map((feature) => ({
      title: feature.heading || feature.title || 'Feature',
      description: feature.description || '',
      img: feature.image || feature.img || 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=600&q=80'
    }))
    : features.map((feature) => feature.title === 'Mobile & Remote access'
      ? {
        ...feature,
        title: t('publicSite.mobileFeature.title'),
        description: t('publicSite.mobileFeature.description')
      }
      : feature);

  const inventoryItems = t(`${pagePrefix}.inventoryItems`, { returnObjects: true });
  const apiSaasPlans = filterPublicPricingPlans(saasData?.data?.data);
  const apiBundlePlans = filterPublicPricingPlans(bundleData?.data?.data);
  const currentPlans = activePlan === 'bundle' ? apiBundlePlans : apiSaasPlans;
  const isPlansLoading = activePlan === 'bundle' ? isLoadingBundle : isLoadingSaas;
  const isPlansError = activePlan === 'bundle' ? isBundleError : isSaasError;

  const openContactModal = () => setModalState({ isOpen: true, type: 'CONTACT', payload: {} });
  const handlePrimaryAction = () => {
    if (page.key === 'contact') {
      openContactModal();
      return;
    }
    document.getElementById(page.sectionId)?.scrollIntoView({ behavior: 'smooth' });
  };
  const openModal = (type, payload = {}) => setModalState({ isOpen: true, type, payload });
  const closeModal = () => setModalState({ isOpen: false, type: null, payload: {} });

  return (
    <div className="min-h-screen bg-white font-sans text-gray-900">
      <PublicSiteHeader onContact={openContactModal} />

      <main className="mx-auto max-w-7xl px-6 pb-20 pt-40 md:pt-36">
        <section className="rounded-[2rem] bg-gradient-to-br from-[#10121b] via-[#24122c] to-[#702283] px-8 py-16 text-white md:px-16 md:py-24">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.2em] text-pink-300">Triaxx POS</p>
          <h1 className="max-w-3xl text-4xl font-bold leading-tight md:text-6xl">{t(`${pagePrefix}.title`)}</h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/80">{t(`${pagePrefix}.description`)}</p>
          <button
            type="button"
            onClick={handlePrimaryAction}
            className="mt-9 inline-flex items-center gap-3 rounded-xl bg-white px-6 py-3.5 font-semibold text-[#702283] transition hover:bg-pink-50"
          >
            {t(`${pagePrefix}.action`)}
            <ArrowRight aria-hidden="true" size={18} />
          </button>
        </section>

        {page.key === 'features' && (
          <>
            <section id="feature-catalog" className="scroll-mt-32 py-16">
              <div className="mb-10 max-w-2xl">
                <h2 className="text-3xl font-bold text-[#1A1A1A] md:text-4xl">{t(`${pagePrefix}.sectionTitle`)}</h2>
              </div>
              {isFeaturesError && (
                <p role="status" className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
                  {t(`${pagePrefix}.loadError`)}
                </p>
              )}
              {isLoadingFeatures ? (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {[0, 1, 2].map((item) => (
                    <div key={item} className="h-[360px] animate-pulse rounded-3xl bg-gray-100" />
                  ))}
                </div>
              ) : (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {displayFeatures.map((feature, index) => (
                    <article key={`${feature.title}-${index}`} className="group overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl">
                      <div className="relative h-56 overflow-hidden">
                        <img
                          src={feature.img}
                          alt={feature.title}
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                          onError={(event) => {
                            event.currentTarget.src = 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=600&q=80';
                          }}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                      </div>
                      <div className="p-6">
                        <h3 className="text-xl font-bold text-[#1A1A1A]">{feature.title}</h3>
                        <p className="mt-3 leading-relaxed text-gray-600">{feature.description}</p>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="grid overflow-hidden rounded-[2rem] bg-[#10121b] text-white md:grid-cols-2">
              <img
                src="https://images.unsplash.com/photo-1600093463592-8e36ae95ef56?auto=format&fit=crop&w=1000&q=80"
                alt=""
                className="h-72 w-full object-cover md:h-full"
              />
              <div className="p-8 md:p-12">
                <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-pink-300">Triaxx POS</p>
                <h2 className="text-3xl font-bold">{t(`${pagePrefix}.offlineTitle`)}</h2>
                <p className="mt-5 text-lg leading-relaxed text-white/80">{t(`${pagePrefix}.offlineDescription`)}</p>
                <p className="mt-4 leading-relaxed text-white/60">{t(`${pagePrefix}.offlineDetail`)}</p>
              </div>
            </section>

            <section className="py-16">
              <div className="mb-10 max-w-2xl">
                <h2 className="text-3xl font-bold text-[#1A1A1A] md:text-4xl">{t(`${pagePrefix}.inventoryTitle`)}</h2>
                <p className="mt-4 leading-relaxed text-gray-600">{t(`${pagePrefix}.inventoryDescription`)}</p>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {(Array.isArray(inventoryItems) ? inventoryItems : []).map((item, index) => (
                  <article key={item.title} className="rounded-2xl border border-gray-200 p-6">
                    <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-purple-50 font-bold text-[#702283]">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <h3 className="font-bold text-[#1A1A1A]">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-gray-600">{item.description}</p>
                  </article>
                ))}
              </div>
            </section>
          </>
        )}

        {page.key === 'subscriptions' && (
          <section id="plan-options" className="scroll-mt-32 py-16">
            <div className="mb-10 text-center">
              <div className="inline-flex rounded-2xl bg-[#F3EBF5] p-1.5">
                <button
                  type="button"
                  aria-pressed={activePlan === 'saas'}
                  onClick={() => setActivePlan('saas')}
                  className={`rounded-xl px-5 py-3 text-sm font-semibold transition md:px-8 ${activePlan === 'saas' ? 'bg-gradient-to-r from-[#702283] to-[#E53935] text-white shadow' : 'text-gray-600 hover:text-gray-900'}`}
                >
                  {t(`${pagePrefix}.saasOnly`)}
                </button>
                <button
                  type="button"
                  aria-pressed={activePlan === 'bundle'}
                  onClick={() => setActivePlan('bundle')}
                  className={`rounded-xl px-5 py-3 text-sm font-semibold transition md:px-8 ${activePlan === 'bundle' ? 'bg-gradient-to-r from-[#702283] to-[#E53935] text-white shadow' : 'text-gray-600 hover:text-gray-900'}`}
                >
                  {t(`${pagePrefix}.bundle`)}
                </button>
              </div>
            </div>

            {isPlansError ? (
              <p role="alert" className="mx-auto max-w-3xl rounded-xl border border-red-200 bg-red-50 p-5 text-center text-red-800">
                {t(`${pagePrefix}.loadError`)}
              </p>
            ) : isPlansLoading ? (
              <div className="grid gap-6 md:grid-cols-3">
                {[0, 1, 2].map((item) => (
                  <div key={item} className="h-[420px] animate-pulse rounded-3xl bg-gray-100" />
                ))}
              </div>
            ) : currentPlans.length > 0 ? (
              <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                {currentPlans.map((plan, index) => {
                  const currency = plan.Currency || plan.currency || plan.Currency_Code || plan.currency_code;
                  return (
                    <article key={plan.Admin_Plan_id || plan.admin_plan_id || plan.id || plan._id || `${plan.PlanName}-${index}`} className={`relative flex flex-col rounded-3xl border bg-white p-8 shadow-sm ${index === 1 ? 'border-[#A2386E] shadow-xl' : 'border-gray-200'}`}>
                      {index === 1 && (
                        <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-[#702283] to-[#E53935] px-4 py-1.5 text-xs font-bold text-white">
                          {t(`${pagePrefix}.bestValue`)}
                        </span>
                      )}
                      <p className="text-xs font-bold uppercase tracking-widest text-gray-500">
                        {plan?.PlanName?.split('+')[0]?.trim()} {t(activePlan === 'bundle' ? 'publicSite.pricing.bundleLabel' : 'publicSite.pricing.saasLabel')}
                      </p>
                      <h3 className="mt-2 text-2xl font-bold text-[#1A1A1A]">{plan.PlanName}</h3>
                      {plan.Price != null && (
                        <p className="mt-5 text-3xl font-bold text-[#A2386E]">
                          {currency ? `${currency} ` : ''}{plan.Price}
                          <span className="ml-1 text-sm font-normal text-gray-500">{t(`${pagePrefix}.perMonth`)}</span>
                        </p>
                      )}
                      {activePlan === 'bundle' && (
                        <p className="mt-5 rounded-xl bg-purple-50 p-3 text-sm leading-relaxed text-purple-900">
                          {t(`${pagePrefix}.bundleContract`)}
                        </p>
                      )}
                      <ul className="my-8 flex-1 space-y-4">
                        {(plan.fesility || []).map((item, itemIndex) => (
                          <li key={`${item.fesilityLine}-${itemIndex}`} className="flex items-start gap-3 text-sm leading-relaxed text-gray-700">
                            <Check aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                            {item.fesilityLine}
                          </li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        onClick={() => openModal('PAYMENT', {
                          planId: plan.Admin_Plan_id || plan.admin_plan_id || plan.id || plan._id,
                          planName: plan.PlanName
                        })}
                        className="w-full rounded-xl bg-gradient-to-r from-[#702283] to-[#E53935] py-3.5 font-semibold text-white transition hover:opacity-90"
                      >
                        {t(`${pagePrefix}.getStarted`)}
                      </button>
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="py-12 text-center text-gray-500">{t(`${pagePrefix}.noPlans`)}</p>
            )}
          </section>
        )}

        {page.key === 'howItWorks' && (
          <section id="how-it-works-steps" className="scroll-mt-32 py-16">
            <h2 className="mb-10 text-center text-3xl font-bold text-[#1A1A1A] md:text-4xl">{t(`${pagePrefix}.stepsTitle`)}</h2>
            <div className="grid gap-6 lg:grid-cols-[1fr_0.9fr] lg:items-center">
              <div className="space-y-4">
                {[
                  t('publicSite.howItWorks.steps.signUp', { returnObjects: true }),
                  t('publicSite.howItWorks.steps.uploadItems', { returnObjects: true }),
                  t('publicSite.howItWorks.steps.automate', { returnObjects: true })
                ].map((step, index) => (
                  <article key={step.title} className="flex gap-5 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                    <span className="text-4xl font-light text-[#A2386E]">{String(index + 1).padStart(2, '0')}</span>
                    <div>
                      <h3 className="text-lg font-bold text-[#1A1A1A]">{step.title}</h3>
                      <p className="mt-2 leading-relaxed text-gray-600">{step.description}</p>
                    </div>
                  </article>
                ))}
              </div>
              <img
                src="https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=1000&q=80"
                alt=""
                className="h-[420px] w-full rounded-3xl object-cover"
              />
            </div>
          </section>
        )}

        {page.key === 'about' && (
          <section id="about-overview" className="scroll-mt-32 grid gap-10 py-16 lg:grid-cols-2 lg:items-center">
            <div className="rounded-[2rem] bg-[#10121b] p-8 text-white md:p-12">
              <p className="mb-4 font-semibold uppercase tracking-widest text-pink-300">{t('publicSite.team.eyebrow')}</p>
              <h2 className="text-3xl font-bold leading-tight md:text-4xl">{t('publicSite.team.title')}</h2>
              <p className="mt-6 leading-relaxed text-white/75">{t('publicSite.team.description')}</p>
              <p className="mt-5 leading-relaxed text-white/60">{t('publicSite.team.valueStatement')}</p>
            </div>
            <img
              src="https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1000&q=80"
              alt=""
              className="h-[420px] w-full rounded-[2rem] object-cover"
            />
          </section>
        )}

        {page.key === 'contact' && (
          <section id="contact-details" className="scroll-mt-32 grid gap-8 py-16 lg:grid-cols-[1fr_0.8fr]">
            <div className="rounded-[2rem] bg-[#F8F5FA] p-8 md:p-12">
              <p className="text-sm font-bold uppercase tracking-widest text-[#A2386E]">{t(`${pagePrefix}.detailsTitle`)}</p>
              <h2 className="mt-3 text-3xl font-bold text-[#1A1A1A]">{t(`${pagePrefix}.title`)}</h2>
              <p className="mt-5 leading-relaxed text-gray-600">{t(`${pagePrefix}.address`)}</p>
              <div className="mt-8 space-y-4">
                <p>
                  <strong>{t(`${pagePrefix}.phoneLabel`)}:</strong>{' '}
                  <a className="text-[#702283] hover:underline" href="tel:8434967759">843-496-7759</a>
                </p>
                <p>
                  <strong>{t(`${pagePrefix}.emailLabel`)}:</strong>{' '}
                  <a className="text-[#702283] hover:underline" href="mailto:info@mastershub.com">info@mastershub.com</a>
                </p>
              </div>
            </div>
            <div className="flex flex-col justify-center rounded-[2rem] bg-[#10121b] p-8 text-white md:p-12">
              <h2 className="text-2xl font-bold">{t(`${pagePrefix}.description`)}</h2>
              <p className="mt-4 leading-relaxed text-white/70">{t('publicSite.team.valueStatement')}</p>
              <button
                type="button"
                onClick={openContactModal}
                className="mt-8 w-fit rounded-xl bg-gradient-to-r from-[#702283] to-[#E53935] px-6 py-3.5 font-semibold text-white transition hover:opacity-90"
              >
                {t(`${pagePrefix}.action`)}
              </button>
            </div>
          </section>
        )}
      </main>

      <PublicSiteFooter onContact={openContactModal} />

      <ModalFactory
        type={modalState.type}
        isOpen={modalState.isOpen}
        onClose={closeModal}
        payload={modalState.payload}
        openModal={openModal}
        navigate={navigate}
      />
    </div>
  );
};

export default PublicInfoPage;
