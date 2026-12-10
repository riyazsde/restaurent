import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import logo from './assets/LOGOPlande.svg';
import useAuthStore from '../store/authStore';
import useLanguageStore from '../store/languageStore';
import { getCookie } from '../utils/cookies';
import { COOKIE_NAMES } from '../utils/constants';

const PublicSiteHeader = ({ isPastHero = true, onContact }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation('common');
  const { isAuthenticated, userRole } = useAuthStore();
  const { setLanguageForAuth } = useLanguageStore();
  const isLoggedIn = isAuthenticated || !!getCookie(COOKIE_NAMES.AUTH_TOKEN);

  const scrollToSection = (sectionId) => {
    if (location.pathname === '/') {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    navigate('/', { state: { scrollToSection: sectionId } });
  };

  const goHome = () => {
    if (location.pathname !== '/') {
      navigate('/');
      return;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <nav
      className="fixed top-4 md:top-6 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] md:w-[calc(100%-4rem)] max-w-7xl z-50 flex items-center justify-between px-6 md:px-8 py-2.5 md:py-3 text-white rounded-full border transition-all duration-300"
      style={{
        backgroundColor: isPastHero ? 'rgba(11, 13, 20, 0.96)' : 'rgba(255, 255, 255, 0.08)',
        backdropFilter: isPastHero ? 'blur(20px)' : 'blur(12px)',
        WebkitBackdropFilter: isPastHero ? 'blur(20px)' : 'blur(12px)',
        borderColor: isPastHero ? 'rgba(255, 255, 255, 0.15)' : 'rgba(255, 255, 255, 0.2)',
        boxShadow: isPastHero ? '0 12px 40px rgba(0, 0, 0, 0.65)' : '0 4px 20px rgba(0, 0, 0, 0.15)'
      }}
    >
      <button type="button" className="flex items-center gap-2 cursor-pointer" aria-label={t('publicSite.navigation.home')} onClick={goHome}>
        <img src={logo} alt="Triaxx Logo" className="h-6 md:h-20" />
      </button>
      <div className="hidden md:flex items-center gap-8 text-[14px] font-medium">
        <button type="button" onClick={goHome} className="text-white hover:text-white transition-colors cursor-pointer" style={{ color: '#ffffff' }}>{t('publicSite.navigation.home')}</button>
        <button type="button" onClick={() => scrollToSection('subscriptions')} className="text-gray-300 hover:text-white transition-colors cursor-pointer" style={{ color: '#d1d5db' }}>{t('publicSite.navigation.subscriptions')}</button>
        <button type="button" onClick={onContact} className="text-gray-300 hover:text-white transition-colors cursor-pointer" style={{ color: '#d1d5db' }}>{t('publicSite.navigation.contact')}</button>
        <button type="button" onClick={() => scrollToSection('about')} className="text-gray-300 hover:text-white transition-colors cursor-pointer" style={{ color: '#d1d5db' }}>{t('publicSite.navigation.about')}</button>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={async () => {
            if (isLoggedIn) {
              navigate(userRole === 'Employee' ? '/employee/quick-order' : '/dashboard/home');
            } else {
              await setLanguageForAuth('en');
              navigate('/register');
            }
          }}
          className="relative flex items-center gap-3 transition-all pl-5 md:pl-6 pr-1.5 py-1.5 rounded-full text-[14px] md:text-[15px] font-medium text-white hover:bg-white/10 active:scale-[0.98] group"
        >
          <div
            className="absolute inset-0 rounded-full p-[1px] bg-gradient-to-r from-[#6409C0] to-[#F0389B] pointer-events-none"
            style={{ WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)', WebkitMaskComposite: 'xor', maskComposite: 'exclude' }}
          ></div>
          <span className="relative z-10 font-semibold text-white tracking-wide" style={{ color: '#ffffff' }}>
            {isLoggedIn ? t('publicSite.navigation.login') : t('publicSite.navigation.register')}
          </span>
          <div className="relative z-10 w-7 h-7 md:w-8 md:h-8 bg-white rounded-full flex items-center justify-center shrink-0 shadow-sm transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
            <svg viewBox="0 0 24 24" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 md:w-[18px] md:h-[18px]">
              <defs>
                <linearGradient id="purpleRedGradientNav" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#6409C0" />
                  <stop offset="100%" stopColor="#F0389B" />
                </linearGradient>
              </defs>
              <path d="M7 17L17 7M7 7h10v10" stroke="url(#purpleRedGradientNav)" />
            </svg>
          </div>
        </button>
      </div>
    </nav>
  );
};

export default PublicSiteHeader;
