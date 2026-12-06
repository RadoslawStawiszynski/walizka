import { NavLink, Outlet, useNavigate, useOutletContext, useParams, Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { TYPE_ICON } from '../components/typeIcon';
import { useFeedback } from '../components/Feedback';
import { countdown, formatDate, todayISO, tripDays } from '../domain/dates';
import type { Trip } from '../domain/types';
import { useT } from '../i18n';
import { useWalizka } from '../store';
import { countdownText } from './Dashboard';

export function useTrip(): Trip {
  return useOutletContext<{ trip: Trip }>().trip;
}

export function TripLayout() {
  const { id } = useParams();
  const trip = useWalizka((s) => s.trips.find((x) => x.id === id));
  const deleteTrip = useWalizka((s) => s.deleteTrip);
  const { t, locale } = useT();
  const navigate = useNavigate();
  const { confirm } = useFeedback();

  if (!trip) {
    return (
      <div className="card stack">
        <p>{t('trip.notFound')}</p>
        <div>
          <Link to="/" className="btn">
            {t('trip.back')}
          </Link>
        </div>
      </div>
    );
  }

  const c = countdown(trip.startDate, trip.endDate, todayISO());
  const base = `/trips/${trip.id}`;

  const onDelete = async () => {
    if (await confirm(t('trip.deleteConfirm', { name: trip.name }), { yes: t('common.delete') })) {
      deleteTrip(trip.id);
      navigate('/');
    }
  };

  return (
    <div>
      <header className="trip-head no-print">
        <Link to="/" className="muted" style={{ fontWeight: 600, textDecoration: 'none' }}>
          ← {t('trip.back')}
        </Link>
        <div className="row between">
          <div>
            <p className="eyebrow" style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
              <Icon name={TYPE_ICON[trip.type]} width={18} height={18} />
              {t(`type.${trip.type}`)}
            </p>
            <h1>{trip.name}</h1>
          </div>
          <div className="row">
            <Link to={`${base}/edit`} className="btn small">
              <Icon name="edit" />
              {t('trip.edit')}
            </Link>
            <button type="button" className="btn small danger" onClick={onDelete}>
              <Icon name="trash" />
              {t('trip.delete')}
            </button>
          </div>
        </div>
        <p className="meta">
          <span>{trip.destination}</span>
          <span>
            {formatDate(trip.startDate, locale)} – {formatDate(trip.endDate, locale, { day: 'numeric', month: 'short', year: 'numeric' })}
          </span>
          <span>{t('days', { count: tripDays(trip.startDate, trip.endDate) })}</span>
          <span>{t('people', { count: trip.travellers.length })}</span>
          <span className={`count-num ${c.phase}`}>{countdownText(t, c)}</span>
        </p>
      </header>

      <nav className="tabs no-print" aria-label={t('trip.sections')}>
        <NavLink to={`${base}/packing`}>
          <Icon name="bag" />
          {t('tab.packing')}
        </NavLink>
        <NavLink to={`${base}/plan`}>
          <Icon name="map" />
          {t('tab.itinerary')}
        </NavLink>
        <NavLink to={`${base}/budget`}>
          <Icon name="wallet" />
          {t('tab.budget')}
        </NavLink>
        <NavLink to={`${base}/weather`}>
          <Icon name="cloud" />
          {t('tab.weather')}
        </NavLink>
      </nav>

      <Outlet context={{ trip }} />
    </div>
  );
}
