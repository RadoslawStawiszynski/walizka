import { Suspense, lazy, useEffect } from 'react';
import { HashRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { FeedbackProvider } from './components/Feedback';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { PackingPage } from './pages/Packing';
import { TripFormPage } from './pages/TripForm';
import { TripLayout } from './pages/TripLayout';
import { useT } from './i18n';
import { useWalizka } from './store';

// Secondary screens are split into their own chunks; the service worker precaches them all for offline use.
const BudgetPage = lazy(() => import('./pages/Budget').then((m) => ({ default: m.BudgetPage })));
const ItineraryPage = lazy(() => import('./pages/Itinerary').then((m) => ({ default: m.ItineraryPage })));
const SettingsPage = lazy(() => import('./pages/Settings').then((m) => ({ default: m.SettingsPage })));
const WeatherPage = lazy(() => import('./pages/Weather').then((m) => ({ default: m.WeatherPage })));

function NotFound() {
  const { t } = useT();
  return (
    <div className="card stack">
      <p>{t('common.notFound')}</p>
      <div>
        <Link to="/" className="btn">
          {t('common.home')}
        </Link>
      </div>
    </div>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="trips/new" element={<TripFormPage />} />
        <Route path="trips/:id/edit" element={<TripFormPage />} />
        <Route path="trips/:id" element={<TripLayout />}>
          <Route index element={<Navigate to="packing" replace />} />
          <Route path="packing" element={<PackingPage />} />
          <Route path="plan" element={<ItineraryPage />} />
          <Route path="budget" element={<BudgetPage />} />
          <Route path="weather" element={<WeatherPage />} />
        </Route>
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

export function App() {
  const ready = useWalizka((s) => s.ready);
  const { t } = useT();
  useEffect(() => {
    void useWalizka.getState().hydrate();
  }, []);

  if (!ready) return <p role="status" style={{ padding: '2rem' }}>{t('common.loading')}</p>;
  return (
    <HashRouter>
      <FeedbackProvider>
        <Suspense fallback={<p role="status" style={{ padding: '2rem' }}>{t('common.loading')}</p>}>
          <AppRoutes />
        </Suspense>
      </FeedbackProvider>
    </HashRouter>
  );
}
