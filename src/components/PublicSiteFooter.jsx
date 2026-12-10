import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import newsletterService from '../services/newsletterService';

const PublicSiteFooter = ({ onContact }) => {
  const { t } = useTranslation('common');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterError, setNewsletterError] = useState('');
  const [isSubmittingNewsletter, setIsSubmittingNewsletter] = useState(false);
  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

  const handleNewsletterSubmit = async (event) => {
    event.preventDefault();
    const email = newsletterEmail.trim();
    if (!email || isSubmittingNewsletter) return;

    setNewsletterError('');
    setIsSubmittingNewsletter(true);
    try {
      const response = await newsletterService.subscribe(email);
      if (response?.success === false) {
        setNewsletterError(response.message || t('publicSite.footer.newsletterError'));
        return;
      }

      setNewsletterEmail('');
      setIsSubscribed(true);
    } catch (error) {
      setNewsletterError(error.response?.data?.message || t('publicSite.footer.newsletterError'));
    } finally {
      setIsSubmittingNewsletter(false);
    }
  };

  return (
    <footer className="bg-white pt-16 pb-16">
      <div className="container mx-auto px-6 max-w-7xl">
        <div className="border-t border-gray-200 pt-16 flex flex-col lg:flex-row justify-between gap-16 lg:gap-24">
          <div className="lg:w-[30%] flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 mb-10">
                <svg viewBox="0 0 40 40" className="w-10 h-10 text-[#A2386E]" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10 14h20M20 14v12M17 26h6M14 14l-3 3v4h5" />
                </svg>
                <span className="text-[32px] font-black tracking-widest text-[#A2386E]">TRIAXX</span>
              </div>

              <h4 className="text-[18px] font-bold text-[#1A1A1A] mb-4">Location</h4>
              <div className="text-[14px] text-[#4B5563] space-y-5">
                <p className="leading-relaxed">
                  <strong className="text-[#1A1A1A] font-semibold">Corporate Head Office:</strong> 3787 Jerry Dove Drive, Florence,<br />
                  South city, 29501, South Africa
                </p>
                <div className="space-y-1">
                  <p><strong className="text-[#1A1A1A] font-semibold">Phone:</strong> 843-496-7759</p>
                  <p><strong className="text-[#1A1A1A] font-semibold">Fax:</strong> 02-222264303</p>
                  <p><strong className="text-[#1A1A1A] font-semibold">Email:</strong> info@mastershub.com</p>
                </div>
              </div>
            </div>

            <div className="mt-20 text-[13px] text-[#A2386E]">
              ©2025 All rights reserved
            </div>
          </div>

          <div className="lg:w-[60%] flex flex-col">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-12 lg:gap-16">
              <div>
                <h4 className="text-[18px] font-bold text-[#1A1A1A] mb-6">{t('publicSite.footer.quickLinks')}</h4>
                <ul className="space-y-4 text-[14px] text-[#4B5563]">
                  <li><Link to="/features" className="hover:text-[#A2386E] transition-colors">{t('publicSite.navigation.features')}</Link></li>
                  <li><Link to="/subscriptions" className="hover:text-[#A2386E] transition-colors">{t('publicSite.navigation.subscriptions')}</Link></li>
                  <li><Link to="/contact-us" className="hover:text-[#A2386E] transition-colors">{t('publicSite.navigation.contact')}</Link></li>
                </ul>
              </div>
              <div>
                <h4 className="text-[18px] font-bold text-[#1A1A1A] mb-6">{t('publicSite.footer.others')}</h4>
                <ul className="space-y-4 text-[14px] text-[#4B5563]">
                  <li><Link to="/how-it-works" className="hover:text-[#A2386E] transition-colors">{t('publicSite.navigation.howItWorks')}</Link></li>
                  <li><Link to="/about-us" onClick={scrollToTop} className="hover:text-[#A2386E] transition-colors">{t('publicSite.navigation.about')}</Link></li>
                </ul>
              </div>
              <div>
                <h4 className="text-[18px] font-bold text-[#1A1A1A] mb-6">{t('publicSite.footer.aboutUs')}</h4>
                <ul className="space-y-4 text-[14px] text-[#4B5563]">
                  <li><Link to="/about-us" onClick={scrollToTop} className="hover:text-[#A2386E] transition-colors">{t('publicSite.navigation.about')}</Link></li>
                  <li><Link to="/contact-us" className="hover:text-[#A2386E] transition-colors">{t('publicSite.navigation.contact')}</Link></li>
                </ul>
              </div>
            </div>

            <div className="mt-16 md:mt-24 max-w-xl">
              {isSubscribed ? (
                <div className="py-4" role="status" aria-live="polite">
                  <h4 className="text-[24px] md:text-[28px] font-bold text-[#1A1A1A] mb-8 tracking-tight">{t('publicSite.footer.subscribed')}</h4>
                  <button type="button" onClick={onContact} className="bg-gradient-to-r from-[#702283] to-[#E53935] text-white hover:opacity-90 transition-opacity py-3.5 px-8 rounded-lg text-[16px] font-medium shadow-md">
                    {t('publicSite.footer.talkToExpert')}
                  </button>
                </div>
              ) : (
                <>
                  <h4 className="text-[18px] font-bold text-[#1A1A1A] mb-3">{t('publicSite.footer.newsletterTitle')}</h4>
                  <p className="text-[14px] text-[#4B5563] mb-8 leading-[1.6]">
                    {t('publicSite.footer.newsletterDescription')}
                  </p>
                  <form onSubmit={handleNewsletterSubmit} className="flex flex-col gap-4 w-full md:w-4/5">
                    <input
                      type="email"
                      name="Email"
                      required
                      autoComplete="email"
                      aria-label={t('publicSite.footer.emailLabel')}
                      aria-invalid={Boolean(newsletterError)}
                      aria-describedby={newsletterError ? 'newsletter-error' : undefined}
                      value={newsletterEmail}
                      onChange={(event) => {
                        setNewsletterEmail(event.target.value);
                        if (newsletterError) setNewsletterError('');
                      }}
                      placeholder={t('publicSite.footer.emailPlaceholder')}
                      className="w-full bg-transparent border-b-[3px] border-[#1A1A1A] pb-2 text-[15px] text-[#1A1A1A] placeholder-[#1A1A1A] focus:outline-none focus:border-[#A2386E] transition-colors"
                    />
                    {newsletterError && (
                      <p id="newsletter-error" role="alert" className="text-sm text-red-700">
                        {newsletterError}
                      </p>
                    )}
                    <button
                      type="submit"
                      disabled={isSubmittingNewsletter}
                      className="bg-gradient-to-r from-[#702283] to-[#E53935] text-white hover:opacity-90 transition-opacity py-3 px-8 rounded-md text-[15px] font-medium w-fit shadow-md disabled:opacity-60"
                    >
                      {isSubmittingNewsletter ? t('publicSite.footer.subscribing') : t('publicSite.footer.signMeUp')}
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default PublicSiteFooter;
