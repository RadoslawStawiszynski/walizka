import { Suspense } from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../App';
import { FeedbackProvider } from '../components/Feedback';
import { usePrefs } from '../i18n';
import { useWalizka } from '../store';
import type { Lang, Snapshot } from '../domain/types';

export const EMPTY: Snapshot = { trips: [], items: [], activities: [], expenses: [] };

/** Mounts the real routes against the real store (backed by fake-indexeddb). */
export function renderApp(path: string, opts: { lang?: Lang; data?: Snapshot } = {}) {
  usePrefs.setState({ lang: opts.lang ?? 'pl' });
  useWalizka.setState({ ...(opts.data ?? EMPTY), ready: true, persistError: null });
  return render(
    <MemoryRouter initialEntries={[path]}>
      <FeedbackProvider>
        <Suspense fallback={<p>loading</p>}>
          <AppRoutes />
        </Suspense>
      </FeedbackProvider>
    </MemoryRouter>,
  );
}
