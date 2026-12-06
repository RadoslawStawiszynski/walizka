import { useMemo } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Field } from '../components/Field';
import { Icon } from '../components/Icon';
import { TYPE_ICON } from '../components/typeIcon';
import { parseMoney } from '../domain/budget';
import { addDays, isValidISO, todayISO, tripDays } from '../domain/dates';
import { tripSchema, type TripFormValues } from '../domain/schemas';
import { TRIP_TYPES } from '../domain/types';
import { useT } from '../i18n';
import { useWalizka } from '../store';
import type { TripInput } from '../store/store';

export function TripFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, lang } = useT();
  const existing = useWalizka((s) => (id ? s.trips.find((x) => x.id === id) : undefined));
  const createTrip = useWalizka((s) => s.createTrip);
  const updateTrip = useWalizka((s) => s.updateTrip);

  const schema = useMemo(() => tripSchema(t), [t]);

  const defaults = useMemo<TripFormValues>(() => {
    if (existing) {
      return {
        name: existing.name,
        destination: existing.destination,
        startDate: existing.startDate,
        endDate: existing.endDate,
        type: existing.type,
        travellers: existing.travellers.map((x) => ({ id: x.id, name: x.name })),
        budget: existing.budgetMinor ? String(existing.budgetMinor / 100).replace('.', lang === 'pl' ? ',' : '.') : '',
      };
    }
    const start = addDays(todayISO(), 14);
    return { name: '', destination: '', startDate: start, endDate: addDays(start, 3), type: 'city', travellers: [{ name: t('common.you') }], budget: '' };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existing?.id]);

  const {
    register,
    control,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<TripFormValues>({ resolver: zodResolver(schema), defaultValues: defaults, mode: 'onTouched' });
  const { fields, append, remove } = useFieldArray({ control, name: 'travellers' });

  const [start, end, travellers] = watch(['startDate', 'endDate', 'travellers']);
  const previewDays = isValidISO(start) && isValidISO(end) && end >= start ? tripDays(start, end) : null;

  const submit = (v: TripFormValues) => {
    const input: TripInput = {
      name: v.name,
      destination: v.destination,
      startDate: v.startDate,
      endDate: v.endDate,
      type: v.type,
      travellers: v.travellers,
      budgetMinor: v.budget.trim() === '' ? undefined : parseMoney(v.budget),
    };
    if (existing) {
      updateTrip(existing.id, input, lang);
      navigate(`/trips/${existing.id}/packing`);
    } else {
      const newId = createTrip(input, lang);
      navigate(`/trips/${newId}/packing`);
    }
  };

  if (id && !existing) return <p>{t('trip.notFound')}</p>;

  return (
    <form className="card stack" onSubmit={handleSubmit(submit)} noValidate style={{ maxWidth: 720 }}>
      <h1 style={{ fontSize: '2rem' }}>{existing ? t('form.editTitle') : t('form.newTitle')}</h1>

      <div className="grid-2">
        <Field label={t('form.name')} error={errors.name?.message}>
          <input className="input" placeholder={t('form.namePh')} autoComplete="off" {...register('name')} />
        </Field>
        <Field label={t('form.destination')} error={errors.destination?.message}>
          <input className="input" placeholder={t('form.destinationPh')} autoComplete="off" {...register('destination')} />
        </Field>
        <Field label={t('form.start')} error={errors.startDate?.message}>
          <input className="input" type="date" {...register('startDate')} />
        </Field>
        <Field label={t('form.end')} error={errors.endDate?.message}>
          <input className="input" type="date" {...register('endDate')} />
        </Field>
      </div>

      <fieldset>
        <legend className="label" style={{ marginBottom: '0.4rem' }}>
          {t('form.type')}
        </legend>
        <div className="type-picker">
          {TRIP_TYPES.map((ty) => (
            <label key={ty}>
              <input type="radio" value={ty} {...register('type')} />
              <Icon name={TYPE_ICON[ty]} />
              {t(`type.${ty}`)}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="stack" style={{ gap: '0.6rem' }}>
        <legend className="label">{t('form.travellers')}</legend>
        {fields.map((f, i) => (
          <div className="traveller-row" key={f.id}>
            <Field label={t('form.traveller', { n: i + 1 })} error={errors.travellers?.[i]?.name?.message}>
              <input className="input" autoComplete="off" {...register(`travellers.${i}.name` as const)} />
            </Field>
            {fields.length > 1 ? (
              <button
                type="button"
                className="icon-btn danger"
                style={{ marginTop: '1.7rem' }}
                onClick={() => remove(i)}
                aria-label={t('form.removeTraveller', { name: travellers?.[i]?.name || String(i + 1) })}
              >
                <Icon name="trash" />
              </button>
            ) : null}
          </div>
        ))}
        {errors.travellers?.root?.message || errors.travellers?.message ? (
          <span className="err" role="alert">
            {errors.travellers?.root?.message ?? errors.travellers?.message}
          </span>
        ) : null}
        <div>
          <button type="button" className="btn small" onClick={() => append({ name: '' })} disabled={fields.length >= 12}>
            <Icon name="plus" />
            {t('form.addTraveller')}
          </button>
        </div>
      </fieldset>

      <Field label={t('form.budget')} error={errors.budget?.message}>
        <input className="input" inputMode="decimal" placeholder={t('form.budgetPh')} autoComplete="off" {...register('budget')} />
      </Field>

      <p className="hint">
        {previewDays ? `${t('form.preview', { days: t('days', { count: previewDays }), people: t('people', { count: travellers?.length ?? 1 }) })}. ` : ''}
        {existing ? t('form.hintRescale') : t('form.hintPacking')}
      </p>

      <div className="modal-actions" style={{ justifyContent: 'flex-start' }}>
        <button type="submit" className="btn primary" disabled={isSubmitting}>
          {existing ? t('form.save') : t('form.create')}
        </button>
        <Link to={existing ? `/trips/${existing.id}` : '/'} className="btn">
          {t('form.cancel')}
        </Link>
      </div>
    </form>
  );
}
