import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n';

const R = 60;
const C = 2 * Math.PI * R;
const COLORS = ['#e4572e', '#f2b134', '#1f6b86', '#2b7551', '#c9496b'];

/** Animated progress ring. Plays a short stamp + confetti when the list becomes 100% packed. */
export function ProgressRing({ packed, total }: { packed: number; total: number }) {
  const { t } = useT();
  const ratio = total === 0 ? 0 : packed / total;
  const done = total > 0 && packed === total;
  const prevDone = useRef(done);
  const [burst, setBurst] = useState(0);

  useEffect(() => {
    if (done && !prevDone.current) setBurst((b) => b + 1);
    prevDone.current = done;
  }, [done]);

  return (
    <div className="ring-wrap" role="img" aria-label={t('pack.progress', { packed, total })}>
      <svg className="ring" viewBox="0 0 150 150" aria-hidden="true">
        <circle className="track" cx="75" cy="75" r={R} />
        <circle className="value" cx="75" cy="75" r={R} strokeDasharray={C} strokeDashoffset={C * (1 - ratio)} />
      </svg>
      <div className="ring-label" aria-hidden="true">
        <span>{Math.round(ratio * 100)}%</span>
        <small>
          {packed}/{total}
        </small>
      </div>
      {done ? (
        <span className="stamp" aria-hidden="true">
          OK!
        </span>
      ) : null}
      {burst > 0 ? (
        <div className="confetti" key={burst} aria-hidden="true">
          {Array.from({ length: 18 }, (_, i) => {
            const angle = (i / 18) * Math.PI * 2;
            const dist = 70 + (i % 3) * 26;
            return (
              <i
                key={i}
                style={
                  {
                    '--c': COLORS[i % COLORS.length],
                    '--x': `${Math.cos(angle) * dist}px`,
                    '--y': `${Math.sin(angle) * dist}px`,
                    '--r': `${(i * 83) % 360}deg`,
                    '--d': `${(i % 4) * 30}ms`,
                  } as React.CSSProperties
                }
              />
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
