import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Field } from '../components/Field';
import { Icon } from '../components/Icon';
import { Modal } from '../components/Modal';
import { SortableList, SortableRow } from '../components/Sortable';
import { eachDay, formatDate } from '../domain/dates';
import { activitySchema, type ActivityFormValues } from '../domain/schemas';
import type { Activity } from '../domain/types';
import { useT } from '../i18n';
import { useWalizka } from '../store';
import { useTrip } from './TripLayout';

function ActivityModal({ tripId, days, editing, defaultDay, onClose }: { tripId: string; days: string[]; editing: Activity | null; defaultDay: string; onClose: () => void }) {
  const { t, locale } = useT();
  const add = useWalizka((s) => s.addActivity);
  const update = useWalizka((s) => s.updateActivity);
  const schema = useMemo(() => activitySchema(t), [t]);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ActivityFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { title: editing?.title ?? '', day: editing?.day ?? defaultDay, time: editing?.time ?? '', note: editing?.note ?? '' },
  });
  const submit = (v: ActivityFormValues) => {
    const input = { day: v.day, title: v.title, time: v.time || undefined, note: v.note || undefined };
    if (editing) update(editing.id, input);
    else add(tripId, input);
    onClose();
  };
  return (
    <form className="stack" onSubmit={handleSubmit(submit)} noValidate>
      <Field label={t('plan.what')} error={errors.title?.message}>
        <input className="input" placeholder={t('plan.whatPh')} autoComplete="off" autoFocus {...register('title')} />
      </Field>
      <div className="grid-2">
        <Field label={t('plan.day.label')} error={errors.day?.message}>
          <select className="input" {...register('day')}>
            {days.map((d, i) => (
              <option key={d} value={d}>
                {t('plan.day', { n: i + 1 })} · {formatDate(d, locale)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('plan.time')} error={errors.time?.message}>
          <input className="input" type="time" {...register('time')} />
        </Field>
      </div>
      <Field label={t('plan.note')} error={errors.note?.message}>
        <textarea className="input" placeholder={t('plan.notePh')} {...register('note')} />
      </Field>
      <div className="modal-actions">
        <button type="button" className="btn" onClick={onClose}>
          {t('common.cancel')}
        </button>
        <button type="submit" className="btn primary">
          {t('common.save')}
        </button>
      </div>
    </form>
  );
}

export function ItineraryPage() {
  const trip = useTrip();
  const { t, locale } = useT();
  const all = useWalizka((s) => s.activities);
  const reorder = useWalizka((s) => s.reorderActivities);
  const step = useWalizka((s) => s.stepActivity);
  const del = useWalizka((s) => s.deleteActivity);
  const days = useMemo(() => eachDay(trip.startDate, trip.endDate), [trip.startDate, trip.endDate]);
  const [modal, setModal] = useState<{ editing: Activity | null; day: string } | null>(null);

  const byDay = useMemo(() => {
    const m = new Map<string, Activity[]>();
    for (const d of days) m.set(d, []);
    for (const a of all) if (a.tripId === trip.id) m.get(a.day)?.push(a);
    for (const list of m.values()) list.sort((a, b) => a.order - b.order);
    return m;
  }, [all, days, trip.id]);

  const total = [...byDay.values()].reduce((s, l) => s + l.length, 0);

  return (
    <div>
      <div className="row between">
        <h2>{t('plan.title')}</h2>
        <button type="button" className="btn primary" onClick={() => setModal({ editing: null, day: days[0] })}>
          <Icon name="plus" />
          {t('plan.add')}
        </button>
      </div>
      <p className="hint" style={{ marginTop: '0.4rem' }}>
        {t('plan.hintDnd')}
      </p>
      {total === 0 ? <p className="card" style={{ marginTop: '1rem' }}>{t('plan.empty')}</p> : null}

      {days.map((d, idx) => {
        const list = byDay.get(d) ?? [];
        return (
          <section className="day" key={d} aria-labelledby={`day-${d}`}>
            <div className="day-badge">
              <div className="day-num" id={`day-${d}`}>
                <small>{t('plan.day', { n: '' }).trim()}</small>
                {idx + 1}
              </div>
              <span className="day-date">{formatDate(d, locale, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
            </div>
            <div className="stack" style={{ gap: '0.5rem' }}>
              <div className="timeline">
                <SortableList
                  className="timeline-list list"
                  ids={list.map((a) => a.id)}
                  nameOf={(id) => list.find((a) => a.id === id)?.title ?? ''}
                  onReorder={(a, o) => reorder(trip.id, d, a, o)}
                >
                  {list.map((a, i) => (
                    <SortableRow key={a.id} id={a.id} className="act-li">
                      {(h, dragging) => (
                        <div className={`act ${dragging ? 'dragging' : ''}`} style={{ marginBottom: '0.5rem' }}>
                          <button type="button" className="icon-btn handle" ref={h.setActivatorNodeRef} aria-label={t('plan.drag', { name: a.title })} {...h.attributes} {...h.listeners}>
                            <Icon name="grip" />
                          </button>
                          <div className="act-body">
                            <div>
                              {a.time ? <span className="act-time">{a.time}</span> : null}
                              <strong>{a.title}</strong>
                            </div>
                            {a.note ? <p className="act-note">{a.note}</p> : null}
                          </div>
                          <span className="actions">
                            <button type="button" className="icon-btn" disabled={i === 0} onClick={() => step(trip.id, a.id, -1)} aria-label={t('plan.up', { name: a.title })}>
                              <Icon name="up" />
                            </button>
                            <button type="button" className="icon-btn" disabled={i === list.length - 1} onClick={() => step(trip.id, a.id, 1)} aria-label={t('plan.down', { name: a.title })}>
                              <Icon name="down" />
                            </button>
                            <button type="button" className="icon-btn" onClick={() => setModal({ editing: a, day: a.day })} aria-label={t('plan.edit', { name: a.title })}>
                              <Icon name="edit" />
                            </button>
                            <button type="button" className="icon-btn danger" onClick={() => del(a.id)} aria-label={t('plan.remove', { name: a.title })}>
                              <Icon name="trash" />
                            </button>
                          </span>
                        </div>
                      )}
                    </SortableRow>
                  ))}
                </SortableList>
              </div>
              <div>
                <button type="button" className="btn small ghost" onClick={() => setModal({ editing: null, day: d })}>
                  <Icon name="plus" />
                  {t('plan.addToDay', { n: idx + 1 })}
                </button>
              </div>
            </div>
          </section>
        );
      })}

      <Modal open={modal !== null} title={modal?.editing ? t('plan.editTitle') : t('plan.newTitle')} onClose={() => setModal(null)}>
        {modal ? <ActivityModal key={modal.editing?.id ?? `new-${modal.day}`} tripId={trip.id} days={days} editing={modal.editing} defaultDay={modal.day} onClose={() => setModal(null)} /> : null}
      </Modal>
    </div>
  );
}
