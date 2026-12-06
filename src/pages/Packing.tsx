import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Field } from '../components/Field';
import { Icon } from '../components/Icon';
import { ProgressRing } from '../components/ProgressRing';
import { SortableList, SortableRow } from '../components/Sortable';
import { useFeedback } from '../components/Feedback';
import { groupByCategory, packingProgress, packingToText } from '../domain/packing';
import { itemSchema, type ItemFormValues } from '../domain/schemas';
import { tripDays } from '../domain/dates';
import { PACK_CATEGORIES, type PackingItem } from '../domain/types';
import { useT } from '../i18n';
import { useWalizka } from '../store';
import { useTrip } from './TripLayout';

function QtyInput({ item, label }: { item: PackingItem; label: string }) {
  const update = useWalizka((s) => s.updateItem);
  const [val, setVal] = useState(String(item.qty));
  useEffect(() => setVal(String(item.qty)), [item.qty]);
  const commit = () => {
    const n = Number(val);
    if (Number.isInteger(n) && n >= 1 && n <= 99) {
      if (n !== item.qty) update(item.id, { qty: n });
    } else setVal(String(item.qty));
  };
  return (
    <input
      className="qty"
      type="text"
      inputMode="numeric"
      value={val}
      aria-label={label}
      onChange={(e) => setVal(e.target.value.replace(/\D/g, '').slice(0, 2))}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }}
    />
  );
}

function ItemRow({ item, tripId, first, last }: { item: PackingItem; tripId: string; first: boolean; last: boolean }) {
  const { t } = useT();
  const toggle = useWalizka((s) => s.toggleItem);
  const del = useWalizka((s) => s.deleteItem);
  const step = useWalizka((s) => s.stepItem);
  return (
    <SortableRow id={item.id} className="li">
      {(h) => (
        <>
          <button
            type="button"
            className="icon-btn handle no-print"
            ref={h.setActivatorNodeRef}
            aria-label={t('pack.drag', { name: item.name })}
            {...h.attributes}
            {...h.listeners}
          >
            <Icon name="grip" />
          </button>
          <label className="check">
            <input type="checkbox" checked={item.packed} onChange={() => toggle(item.id)} aria-label={t('pack.check', { name: item.name })} />
            <span className="box" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M5 12.5 10 17.5 19 7" />
              </svg>
            </span>
            <span className="item-name">{item.name}</span>
          </label>
          <QtyInput item={item} label={t('pack.editQty', { name: item.name })} />
          <span className="actions no-print">
            <button type="button" className="icon-btn" disabled={first} onClick={() => step(tripId, item.id, -1)} aria-label={t('pack.up', { name: item.name })}>
              <Icon name="up" />
            </button>
            <button type="button" className="icon-btn" disabled={last} onClick={() => step(tripId, item.id, 1)} aria-label={t('pack.down', { name: item.name })}>
              <Icon name="down" />
            </button>
            <button type="button" className="icon-btn danger" onClick={() => del(item.id)} aria-label={t('pack.remove', { name: item.name })}>
              <Icon name="trash" />
            </button>
          </span>
        </>
      )}
    </SortableRow>
  );
}

export function PackingPage() {
  const trip = useTrip();
  const { t, lang } = useT();
  const { toast } = useFeedback();
  const allItems = useWalizka((s) => s.items);
  const addItem = useWalizka((s) => s.addItem);
  const reorder = useWalizka((s) => s.reorderItems);
  const addMissing = useWalizka((s) => s.addMissingItems);
  const uncheckAll = useWalizka((s) => s.uncheckAll);

  const items = useMemo(() => allItems.filter((i) => i.tripId === trip.id), [allItems, trip.id]);
  const groups = useMemo(() => groupByCategory(items), [items]);
  const progress = packingProgress(items);
  const days = tripDays(trip.startDate, trip.endDate);

  const schema = useMemo(() => itemSchema(t), [t]);
  const nameRef = useRef<HTMLInputElement | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ItemFormValues>({ resolver: zodResolver(schema), defaultValues: { name: '', qty: '1', category: 'other' } });
  const nameReg = register('name');

  const onAdd = (v: ItemFormValues) => {
    addItem(trip.id, { name: v.name, qty: Number(v.qty), category: v.category });
    reset({ name: '', qty: '1', category: v.category });
    nameRef.current?.focus();
  };

  const asText = () => packingToText(t('pack.printTitle', { name: trip.name }), items, (c) => t(`cat.${c}`));

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(asText());
      toast(t('pack.copied'));
    } catch {
      toast(t('pack.copied'));
    }
  };
  const share = async () => {
    try {
      await navigator.share({ title: trip.name, text: asText() });
    } catch {
      /* cancelled by the user */
    }
  };

  const fill = () => {
    const n = addMissing(trip.id, lang);
    toast(n > 0 ? t('pack.fillDone', { count: n }) : t('pack.fillNone'));
  };

  return (
    <div className="pack-layout">
      <div>
        <h2 className="print-only">{t('pack.printTitle', { name: trip.name })}</h2>
        <form className="card add-item no-print" onSubmit={handleSubmit(onAdd)} noValidate aria-label={t('pack.add')}>
          <Field label={t('pack.addName')} error={errors.name?.message}>
            <input
              className="input"
              placeholder={t('pack.addNamePh')}
              autoComplete="off"
              {...nameReg}
              ref={(el) => {
                nameReg.ref(el);
                nameRef.current = el;
              }}
            />
          </Field>
          <Field label={t('pack.qty')} error={errors.qty?.message}>
            <input className="input" inputMode="numeric" {...register('qty')} />
          </Field>
          <Field label={t('pack.category')}>
            <select className="input" {...register('category')}>
              {PACK_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t(`cat.${c}`)}
                </option>
              ))}
            </select>
          </Field>
          <div style={{ alignSelf: 'end' }}>
            <button type="submit" className="btn primary">
              <Icon name="plus" />
              {t('pack.add')}
            </button>
          </div>
        </form>

        <p className="hint no-print" style={{ marginTop: '0.8rem' }}>
          {t('pack.hintDnd')}
        </p>

        {groups.length === 0 ? (
          <p className="card" style={{ marginTop: '1rem' }}>
            {t('pack.empty')}
          </p>
        ) : null}

        {groups.map((g) => (
          <section className="cat" key={g.category} aria-labelledby={`cat-${g.category}`}>
            <div className="cat-head">
              <h3 id={`cat-${g.category}`}>{t(`cat.${g.category}`)}</h3>
              <span className="count">{t('pack.catCount', { packed: g.items.filter((i) => i.packed).length, total: g.items.length })}</span>
            </div>
            <SortableList
              ids={g.items.map((i) => i.id)}
              nameOf={(id) => g.items.find((i) => i.id === id)?.name ?? ''}
              onReorder={(a, o) => reorder(trip.id, g.category, a, o)}
            >
              {g.items.map((item, idx) => (
                <ItemRow key={item.id} item={item} tripId={trip.id} first={idx === 0} last={idx === g.items.length - 1} />
              ))}
            </SortableList>
          </section>
        ))}
      </div>

      <aside className="side no-print" aria-label={t('pack.title')}>
        <section className="card stack" style={{ justifyItems: 'center', textAlign: 'center' }}>
          <ProgressRing packed={progress.packed} total={progress.total} />
          <p aria-live="polite" style={{ fontWeight: 650 }}>
            {progress.total > 0 && progress.packed === progress.total ? t('pack.allDone') : t('pack.progress', progress)}
          </p>
          <p className="hint">{t('pack.perPerson', { days: t('days', { count: days }), people: t('people', { count: trip.travellers.length }) })}</p>
        </section>
        <section className="card stack" style={{ gap: '0.5rem' }}>
          <button type="button" className="btn small" onClick={fill}>
            <Icon name="wand" />
            {t('pack.fill')}
          </button>
          <button type="button" className="btn small" onClick={() => uncheckAll(trip.id)} disabled={progress.packed === 0}>
            <Icon name="reset" />
            {t('pack.uncheck')}
          </button>
          <button type="button" className="btn small" onClick={copy}>
            <Icon name="copy" />
            {t('pack.copy')}
          </button>
          {typeof navigator !== 'undefined' && 'share' in navigator ? (
            <button type="button" className="btn small" onClick={share}>
              <Icon name="share" />
              {t('pack.share')}
            </button>
          ) : null}
          <button type="button" className="btn small" onClick={() => window.print()}>
            <Icon name="print" />
            {t('pack.print')}
          </button>
        </section>
      </aside>
    </div>
  );
}
