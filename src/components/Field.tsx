import { useId, type ReactElement, cloneElement } from 'react';

interface Props {
  label: string;
  error?: string;
  hint?: string;
  optional?: string;
  children: ReactElement<{ id?: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }>;
  className?: string;
}

/** Label + control + error wired together with ids so screen readers announce the message. */
export function Field({ label, error, hint, optional, children, className }: Props) {
  const id = useId();
  const errId = `${id}-err`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`field ${className ?? ''}`}>
      <label htmlFor={id}>
        {label} {optional ? <small>({optional})</small> : null}
      </label>
      {cloneElement(children, { id, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy })}
      {hint ? (
        <span id={hintId} className="hint">
          {hint}
        </span>
      ) : null}
      {error ? (
        <span id={errId} className="err" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
