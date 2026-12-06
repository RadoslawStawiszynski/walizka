import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { TYPE_ICON } from '../components/typeIcon';
import { useFeedback } from '../components/Feedback';
import { countdown, formatDate, todayISO, tripDays } from '../domain/dates';
import { buildDemo, mergeSnapshots } from '../domain/demo';
import { packingProgress } from '../domain/packing';
import type { PackingItem, Trip } from '../domain/types';
import { useT, type Translate } from '../i18n';
import { useWalizka } from '../store';

export function countdownText(t: Translate, c: ReturnType<typeof countdown>): string {
  if (c.phase === 'upcoming') return c.days === 0 ? t('cd.today') : t('cd.upcoming', { count: c.days });
  if (c.phase === 'ongoing') return t('cd.ongoing', { count: c.days });
  return c.days === 0 ? t('cd.pastToday') : t('cd.past', { count: c.days });
}

function TripTag({ trip, items }: { trip: Trip; items: PackingItem[] }) {
  const { t, locale } = useT();
  const c = countdown(trip.startDate, trip.endDate, todayISO());
  const p = packingProgress(items);
  const days = tripDays(trip.startDate, trip.endDate);
  return (
    <li>
      <Link to={`/trips/${trip.id}`} className="tag">
        <span className="tag-type">
          <Icon name={TYPE_ICON[trip.type]} />
          {t(`type.${trip.type}`)}
        </span>
        <div>
          <h3>{trip.name}</h3>
          <p className="tag-meta">
            {trip.destination} · {formatDate(trip.startDate, locale)} – {formatDate(trip.endDate, locale, { day: 'numeric', month: 'short', year: 'numeric' })}
          </p>
          <p className="tag-meta">
            {t('days', { count: days })} · {t('people', { count: trip.travellers.length })}
          </p>
        </div>
        <div>
          <div
            className="bar"
            role="progressbar"
            aria-label={t('dash.packed')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(p.ratio * 100)}
            aria-valuetext={p.total === 0 ? t('dash.noItems') : t('pack.progress', { packed: p.packed, total: p.total })}
          >
            <span style={{ width: `${p.ratio * 100}%` }} />
          </div>
          <p className="tag-meta" style={{ marginTop: '0.3rem' }}>
            {t('dash.packed')}: {p.packed}/{p.total}
          </p>
        </div>
        <div className="tag-count">
          <span className={`count-num ${c.phase}`}>{countdownText(t, c)}</span>
        </div>
      </Link>
    </li>
  );
}

export function Dashboard() {
  const { t, lang } = useT();
  const trips = useWalizka((s) => s.trips);
  const items = useWalizka((s) => s.items);
  const { toast } = useFeedback();

  const today = todayISO();
  const { upcoming, past } = useMemo(() => {
    const sorted = trips.slice().sort((a, b) => a.startDate.localeCompare(b.startDate));
    return {
      upcoming: sorted.filter((x) => x.endDate >= today),
      past: sorted.filter((x) => x.endDate < today).reverse(),
    };
  }, [trips, today]);

  const itemsOf = (id: string) => items.filter((i) => i.tripId === id);

  const loadDemo = () => {
    const s = useWalizka.getState();
    s.replaceAll(mergeSnapshots(s.snapshot(), buildDemo(lang)));
    toast(t('set.demoDone'));
  };

  return (
    <div className="stack">
      <section className="hero">
        <p className="eyebrow">{t('app.tagline')}</p>
        <h1>{t('dash.title')}</h1>
        <p>{t('dash.lead')}</p>
        <div className="row">
          <Link to="/trips/new" className="btn primary">
            <Icon name="plus" />
            {t('dash.new')}
          </Link>
          {trips.length === 0 ? (
            <button type="button" className="btn" onClick={loadDemo}>
              <Icon name="wand" />
              {t('dash.demo')}
            </button>
          ) : null}
        </div>
      </section>

      {trips.length === 0 ? (
        <section className="card empty">
          <Icon name="bag" />
          <h2>{t('dash.emptyTitle')}</h2>
          <p className="muted">{t('dash.emptyText')}</p>
        </section>
      ) : null}

      {upcoming.length > 0 ? (
        <section aria-labelledby="up-h">
          <h2 id="up-h" className="section-title">
            {t('dash.upcoming')}
          </h2>
          <ul className="tags">
            {upcoming.map((trip) => (
              <TripTag key={trip.id} trip={trip} items={itemsOf(trip.id)} />
            ))}
          </ul>
        </section>
      ) : null}

      {past.length > 0 ? (
        <section aria-labelledby="past-h">
          <h2 id="past-h" className="section-title">
            {t('dash.past')}
          </h2>
          <ul className="tags">
            {past.map((trip) => (
              <TripTag key={trip.id} trip={trip} items={itemsOf(trip.id)} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
