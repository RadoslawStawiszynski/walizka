import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { Modal } from './Modal';
import { useT } from '../i18n';

interface Ctx {
  toast(message: string): void;
  confirm(message: string, opts?: { danger?: boolean; yes?: string }): Promise<boolean>;
}

const FeedbackContext = createContext<Ctx | null>(null);

export function useFeedback(): Ctx {
  const c = useContext(FeedbackContext);
  if (!c) throw new Error('FeedbackProvider missing');
  return c;
}

/** Toasts (polite live region) and an accessible promise-based confirm dialog replacing window.confirm. */
export function FeedbackProvider({ children }: { children: ReactNode }) {
  const { t } = useT();
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([]);
  const [ask, setAsk] = useState<{ message: string; danger: boolean; yes?: string } | null>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);
  const seq = useRef(0);

  const toast = useCallback((text: string) => {
    const id = ++seq.current;
    setToasts((l) => [...l, { id, text }]);
    window.setTimeout(() => setToasts((l) => l.filter((x) => x.id !== id)), 3200);
  }, []);

  const confirm = useCallback<Ctx['confirm']>((message, opts) => {
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
      setAsk({ message, danger: opts?.danger ?? true, yes: opts?.yes });
    });
  }, []);

  const settle = (v: boolean) => {
    resolver.current?.(v);
    resolver.current = null;
    setAsk(null);
  };

  const value = useMemo(() => ({ toast, confirm }), [toast, confirm]);

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((x) => (
          <div key={x.id} className="toast">
            {x.text}
          </div>
        ))}
      </div>
      <Modal open={ask !== null} title={t('common.confirm')} onClose={() => settle(false)}>
        <p>{ask?.message}</p>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={() => settle(false)}>
            {t('common.cancel')}
          </button>
          <button type="button" className={`btn ${ask?.danger ? 'danger' : 'primary'}`} onClick={() => settle(true)}>
            {ask?.yes ?? t('common.confirm')}
          </button>
        </div>
      </Modal>
    </FeedbackContext.Provider>
  );
}
