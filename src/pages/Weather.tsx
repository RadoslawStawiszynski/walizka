import { useEffect, useState } from 'react';
import { WeatherIcon } from '../components/Icon';
import { formatDate } from '../domain/dates';
import type { DayForecast } from '../domain/weather';
import { weatherProvider } from '../domain/weather-provider';
import { useT } from '../i18n';
import { useTrip } from './TripLayout';

export function hintsFor(days: DayForecast[]): ('wx.hintRain' | 'wx.hintHot' | 'wx.hintCold' | 'wx.hintWind')[] {
  const out: ('wx.hintRain' | 'wx.hintHot' | 'wx.hintCold' | 'wx.hintWind')[] = [];
  if (days.some((d) => d.precipChance >= 50)) out.push('wx.hintRain');
  if (days.some((d) => d.tempMaxC >= 26)) out.push('wx.hintHot');
  if (days.some((d) => d.tempMinC <= 5)) out.push('wx.hintCold');
  if (days.some((d) => d.windKmh >= 35)) out.push('wx.hintWind');
  return out;
}

export function WeatherPage() {
  const trip = useTrip();
  const { t, locale } = useT();
  const [state, setState] = useState<{ status: 'loading' } | { status: 'error' } | { status: 'ok'; days: DayForecast[] }>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    weatherProvider
      .getForecast({ destination: trip.destination, startDate: trip.startDate, endDate: trip.endDate, type: trip.type })
      .then((days) => !cancelled && setState({ status: 'ok', days }))
      .catch(() => !cancelled && setState({ status: 'error' }));
    return () => {
      cancelled = true;
    };
  }, [trip.destination, trip.startDate, trip.endDate, trip.type]);

  return (
    <div className="stack">
      <h2>
        {t('wx.title')}: {trip.destination}
      </h2>
      {weatherProvider.isMock ? (
        <p className="banner" role="note">
          {t('wx.mock')}
        </p>
      ) : null}
      {state.status === 'loading' ? <p role="status">{t('wx.loading')}</p> : null}
      {state.status === 'error' ? <p className="banner error" role="alert">{t('wx.error')}</p> : null}
      {state.status === 'ok' ? (
        <>
          <ul className="wx-grid" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {state.days.map((d) => (
              <li className="wx" key={d.date}>
                <strong>{formatDate(d.date, locale, { weekday: 'short', day: 'numeric', month: 'short' })}</strong>
                <WeatherIcon condition={d.condition} className="wx-icon" />
                <span className="temp">{d.tempMaxC}°</span>
                <span className="small">{t('wx.range', { min: d.tempMinC, max: d.tempMaxC })}</span>
                <span className="small">{t(`wx.cond.${d.condition}`)}</span>
                <span className="small">{t('wx.rain', { value: d.precipChance })}</span>
                <span className="small">{t('wx.wind', { value: d.windKmh })}</span>
              </li>
            ))}
          </ul>
          <section className="card">
            <h3 style={{ marginBottom: '0.5rem' }}>{t('wx.hints')}</h3>
            <ul className="hint-list">
              {(hintsFor(state.days).length ? hintsFor(state.days) : (['wx.hintNone'] as const)).map((k) => (
                <li key={k}>{t(k)}</li>
              ))}
            </ul>
          </section>
        </>
      ) : null}
    </div>
  );
}
