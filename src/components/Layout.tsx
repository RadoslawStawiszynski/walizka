import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Icon, Logo } from './Icon';
import { useT, usePrefs } from '../i18n';
import { useWalizka } from '../store';

function useOnline() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

export function Layout() {
  const { t, lang } = useT();
  const { theme, setTheme, setLang } = usePrefs();
  const online = useOnline();
  const location = useLocation();
  const persistError = useWalizka((s) => s.persistError);
  const [dark, setDark] = useState(false);
  const inSettings = location.pathname.startsWith('/settings');

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const resolve = () => (theme === 'auto' ? !!mq?.matches : theme === 'dark');
    const apply = () => {
      const isDark = resolve();
      setDark(isDark);
      document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark ? '#0f2327' : '#12343b');
    };
    apply();
    mq?.addEventListener?.('change', apply);
    return () => mq?.removeEventListener?.('change', apply);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = `${t('app.name')} - ${t('app.tagline')}`;
  }, [lang, t]);

  // Move focus to the page on route change so keyboard and screen-reader users land on new content.
  useEffect(() => {
    document.getElementById('main')?.focus({ preventScroll: true });
  }, [location.pathname]);

  return (
    <>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>
        {t('app.skip')}
      </a>
      <header className="topbar no-print">
        <div className="topbar-inner">
          <NavLink to="/" className="brand" aria-label={`${t('app.name')}: ${t('nav.trips')}`}>
            <Logo />
            <span>{t('app.name')}</span>
          </NavLink>
          <nav className="nav" aria-label={t('nav.main')}>
            <NavLink to="/" end={false} className={inSettings ? '' : 'active'} aria-current={inSettings ? undefined : 'page'}>
              {t('nav.trips')}
            </NavLink>
            <NavLink to="/settings">{t('nav.settings')}</NavLink>
          </nav>
          <div className="tools">
            <span className={`pill ${online ? '' : 'off'}`}>{online ? t('nav.online') : t('nav.offline')}</span>
            <div className="seg" role="group" aria-label={t('nav.lang')}>
              <button type="button" aria-pressed={lang === 'pl'} onClick={() => setLang('pl')} lang="pl">
                PL
              </button>
              <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')} lang="en">
                EN
              </button>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setTheme(dark ? 'light' : 'dark')}
              aria-label={dark ? t('theme.toLight') : t('theme.toDark')}
              title={dark ? t('theme.toLight') : t('theme.toDark')}
            >
              <Icon name={dark ? 'sun' : 'moon'} />
            </button>
          </div>
        </div>
      </header>
      <main id="main" className="page" tabIndex={-1}>
        {persistError ? (
          <p className="banner error" role="alert" style={{ marginBottom: '1rem' }}>
            {t('set.persistError', { error: persistError })}
          </p>
        ) : null}
        <Outlet />
      </main>
      <footer className="footer no-print">{t('footer.text')}</footer>
    </>
  );
}
