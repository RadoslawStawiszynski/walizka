import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { useFeedback } from '../components/Feedback';
import { parseBackup, serializeBackup } from '../domain/backup';
import { buildDemo, mergeSnapshots } from '../domain/demo';
import { useT, usePrefs } from '../i18n';
import { useWalizka } from '../store';

export function SettingsPage() {
  const { t, lang } = useT();
  const { theme, setTheme, setLang } = usePrefs();
  const { toast, confirm } = useFeedback();
  const fileRef = useRef<HTMLInputElement>(null);
  const [swReady, setSwReady] = useState(false);

  useEffect(() => {
    navigator.serviceWorker?.getRegistration().then((r) => setSwReady(!!r?.active));
  }, []);

  const exportJson = () => {
    const text = serializeBackup(useWalizka.getState().snapshot());
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `walizka-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    const res = parseBackup(await file.text());
    if (fileRef.current) fileRef.current.value = '';
    if (!res.ok) {
      toast(t('set.importBad'));
      return;
    }
    if (!(await confirm(t('set.importConfirm'), { yes: t('set.import') }))) return;
    useWalizka.getState().replaceAll(res.snapshot);
    toast(t('set.importOk', { trips: res.snapshot.trips.length }));
  };

  const addDemo = () => {
    const s = useWalizka.getState();
    s.replaceAll(mergeSnapshots(s.snapshot(), buildDemo(lang)));
    toast(t('set.demoDone'));
  };

  const clear = async () => {
    if (await confirm(t('set.clearConfirm'), { yes: t('common.delete') })) useWalizka.getState().clearAll();
  };

  return (
    <div className="stack" style={{ maxWidth: 760 }}>
      <h1 style={{ fontSize: '2.2rem' }}>{t('set.title')}</h1>

      <section className="card stack">
        <div className="field">
          <span className="label">{t('set.language')}</span>
          <div className="seg" role="group" aria-label={t('set.language')} style={{ width: 'fit-content' }}>
            <button type="button" aria-pressed={lang === 'pl'} onClick={() => setLang('pl')}>
              Polski
            </button>
            <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>
              English
            </button>
          </div>
        </div>
        <div className="field">
          <span className="label">{t('set.theme')}</span>
          <div className="seg" role="group" aria-label={t('set.theme')} style={{ width: 'fit-content' }}>
            <button type="button" aria-pressed={theme === 'auto'} onClick={() => setTheme('auto')}>
              {t('set.themeAuto')}
            </button>
            <button type="button" aria-pressed={theme === 'light'} onClick={() => setTheme('light')}>
              {t('theme.light')}
            </button>
            <button type="button" aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}>
              {t('theme.dark')}
            </button>
          </div>
        </div>
      </section>

      <section className="card stack" aria-labelledby="data-h">
        <h2 id="data-h">{t('set.data')}</h2>
        <p className="muted">{t('set.dataText')}</p>
        <div className="row">
          <button type="button" className="btn" onClick={exportJson}>
            <Icon name="download" />
            {t('set.export')}
          </button>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
            <Icon name="upload" />
            {t('set.import')}
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} aria-label={t('set.import')} data-testid="import-file" onChange={(e) => void onFile(e.target.files?.[0])} />
        </div>
        <p className="hint">{t('set.importHint')}</p>
        <div className="row">
          <button type="button" className="btn" onClick={addDemo}>
            <Icon name="wand" />
            {t('set.demo')}
          </button>
          <button type="button" className="btn danger" onClick={clear}>
            <Icon name="trash" />
            {t('set.clear')}
          </button>
        </div>
      </section>

      <section className="card stack" aria-labelledby="off-h">
        <h2 id="off-h">{t('set.offline')}</h2>
        <p className="muted">{t('set.offlineText')}</p>
        <p className="banner" role="status" data-testid="sw-status">
          {swReady ? t('set.offlineReady') : t('set.offlineNot')}
        </p>
      </section>

      <section className="card stack" aria-labelledby="about-h">
        <h2 id="about-h">{t('set.about')}</h2>
        <p className="muted">{t('set.aboutText')}</p>
      </section>
    </div>
  );
}
