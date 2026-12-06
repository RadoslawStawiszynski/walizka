import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Field } from '../components/Field';
import { Icon } from '../components/Icon';
import { Modal } from '../components/Modal';
import { RATES_TO_PLN, balances, convertMinor, formatMoney, parseMoney, settle, totalIn, totalsByCategory } from '../domain/budget';
import { expenseSchema, type ExpenseFormValues } from '../domain/schemas';
import { CURRENCIES, EXPENSE_CATEGORIES, type Currency, type Expense, type ExpenseCategory, type Trip } from '../domain/types';
import { useT } from '../i18n';
import { useWalizka } from '../store';
import { useTrip } from './TripLayout';

export const CATEGORY_COLORS: Record<ExpenseCategory, string> = {
  transport: '#1f6b86',
  lodging: '#e4572e',
  food: '#f2b134',
  activities: '#2b7551',
  shopping: '#8a5a9e',
  other: '#7b8b8e',
};

const R = 70;
const C = 2 * Math.PI * R;

function Donut({ data, total, label }: { data: { category: ExpenseCategory; minor: number }[]; total: number; label: string }) {
  let acc = 0;
  return (
    <svg className="donut" viewBox="0 0 190 190" role="img" aria-label={label}>
      <g transform="rotate(-90 95 95)">
        <circle cx="95" cy="95" r={R} stroke="var(--paper-2)" />
        {data
          .filter((d) => d.minor > 0)
          .map((d) => {
            const len = (d.minor / total) * C;
            const el = (
              <circle
                key={d.category}
                cx="95"
                cy="95"
                r={R}
                stroke={CATEGORY_COLORS[d.category]}
                strokeDasharray={`${Math.max(0, len - 2)} ${C - Math.max(0, len - 2)}`}
                strokeDashoffset={-acc}
              />
            );
            acc += len;
            return el;
          })}
      </g>
    </svg>
  );
}

function minorToInput(minor: number, lang: string): string {
  const s = (minor / 100).toFixed(2).replace(/\.00$/, '');
  return lang === 'pl' ? s.replace('.', ',') : s;
}

function ExpenseForm({ trip, editing, onClose }: { trip: Trip; editing: Expense | null; onClose: () => void }) {
  const { t, lang } = useT();
  const add = useWalizka((s) => s.addExpense);
  const update = useWalizka((s) => s.updateExpense);
  const schema = useMemo(() => expenseSchema(t), [t]);
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<ExpenseFormValues>({
    resolver: zodResolver(schema),
    defaultValues: editing
      ? { title: editing.title, amount: minorToInput(editing.amountMinor, lang), currency: editing.currency, category: editing.category, paidBy: editing.paidBy, splitAmong: editing.splitAmong }
      : { title: '', amount: '', currency: 'PLN', category: 'food', paidBy: trip.travellers[0].id, splitAmong: trip.travellers.map((x) => x.id) },
  });
  const split = watch('splitAmong');
  const toggle = (id: string) => setValue('splitAmong', split.includes(id) ? split.filter((x) => x !== id) : [...split, id], { shouldValidate: true });

  const submit = (v: ExpenseFormValues) => {
    const input = { title: v.title, category: v.category, amountMinor: parseMoney(v.amount), currency: v.currency, paidBy: v.paidBy, splitAmong: v.splitAmong };
    if (editing) update(editing.id, input);
    else add(trip.id, input);
    onClose();
  };

  return (
    <form className="stack" onSubmit={handleSubmit(submit)} noValidate>
      <Field label={t('bud.what')} error={errors.title?.message}>
        <input className="input" placeholder={t('bud.whatPh')} autoComplete="off" autoFocus {...register('title')} />
      </Field>
      <div className="grid-2">
        <Field label={t('bud.amount')} error={errors.amount?.message}>
          <input className="input" inputMode="decimal" autoComplete="off" {...register('amount')} />
        </Field>
        <Field label={t('bud.currency')}>
          <select className="input" {...register('currency')}>
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label={t('bud.category')}>
          <select className="input" {...register('category')}>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(`ecat.${c}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('bud.paidBy')}>
          <select className="input" {...register('paidBy')}>
            {trip.travellers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <fieldset>
        <legend className="label" style={{ marginBottom: '0.4rem' }}>
          {t('bud.splitAmong')}
        </legend>
        <div className="checks">
          {trip.travellers.map((p) => (
            <label key={p.id}>
              <input type="checkbox" checked={split.includes(p.id)} onChange={() => toggle(p.id)} />
              {p.name}
            </label>
          ))}
        </div>
        <p className="hint" style={{ marginTop: '0.4rem' }}>
          {t('bud.splitHint')}
        </p>
        {errors.splitAmong?.message ? (
          <p className="err" role="alert">
            {errors.splitAmong.message}
          </p>
        ) : null}
      </fieldset>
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

export function BudgetPage() {
  const trip = useTrip();
  const { t, locale, lang } = useT();
  const allExpenses = useWalizka((s) => s.expenses);
  const del = useWalizka((s) => s.deleteExpense);
  const [cur, setCur] = useState<Currency>('PLN');
  const [modal, setModal] = useState<{ editing: Expense | null } | null>(null);

  const expenses = useMemo(() => allExpenses.filter((e) => e.tripId === trip.id).sort((a, b) => b.createdAt - a.createdAt), [allExpenses, trip.id]);
  const money = (minor: number) => formatMoney(minor, cur, locale);
  const total = totalIn(expenses, cur);
  const perCat = totalsByCategory(expenses, cur);
  const bal = balances(expenses, trip.travellers, cur);
  const transfers = settle(bal);
  const nameOf = (id: string) => trip.travellers.find((p) => p.id === id)?.name ?? '?';
  const limit = trip.budgetMinor !== undefined ? convertMinor(trip.budgetMinor, 'PLN', cur) : undefined;
  const maxBar = Math.max(1, ...bal.flatMap((b) => [b.paid, b.share]));

  return (
    <div className="stack">
      <div className="row between">
        <h2>{t('bud.title')}</h2>
        <div className="row">
          <div className="seg" role="group" aria-label={t('bud.display')}>
            {CURRENCIES.map((c) => (
              <button key={c} type="button" aria-pressed={cur === c} onClick={() => setCur(c)}>
                {c}
              </button>
            ))}
          </div>
          <button type="button" className="btn primary" onClick={() => setModal({ editing: null })}>
            <Icon name="plus" />
            {t('bud.add')}
          </button>
        </div>
      </div>

      <div className="stats">
        <section className="card stat">
          <p className="muted">{t('bud.total')}</p>
          <p className="big" data-testid="total">{money(total)}</p>
        </section>
        <section className="card stat">
          <p className="muted">{t('bud.perPerson')}</p>
          <p className="big">{money(Math.round(total / trip.travellers.length))}</p>
        </section>
        <section className="card stat">
          <p className="muted">{t('bud.limit')}</p>
          {limit === undefined ? (
            <p className="hint">{t('bud.noLimit')}</p>
          ) : (
            <>
              <p className="big">{money(limit)}</p>
              <div
                className={`bar ${total > limit ? 'over' : ''}`}
                role="progressbar"
                aria-label={t('bud.limit')}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.min(100, Math.round((total / limit) * 100))}
                aria-valuetext={t('bud.ofLimit', { percent: Math.round((total / limit) * 100) })}
                style={{ margin: '0.5rem 0 0.3rem' }}
              >
                <span style={{ width: `${Math.min(100, (total / limit) * 100)}%` }} />
              </div>
              <p className="hint">{total > limit ? t('bud.over', { amount: money(total - limit) }) : t('bud.left', { amount: money(limit - total) })}</p>
            </>
          )}
        </section>
      </div>

      <div className="grid-2">
        <section className="card" aria-labelledby="bycat">
          <h3 id="bycat" style={{ marginBottom: '0.8rem' }}>
            {t('bud.byCategory')}
          </h3>
          {total === 0 ? (
            <p className="muted">{t('bud.noData')}</p>
          ) : (
            <div className="donut-wrap">
              <Donut data={perCat} total={total} label={t('bud.chartLabel')} />
              <ul className="legend">
                {perCat
                  .filter((d) => d.minor > 0)
                  .map((d) => (
                    <li key={d.category}>
                      <span className="sw" style={{ background: CATEGORY_COLORS[d.category] }} />
                      {t(`ecat.${d.category}`)}
                      <span className="amt">{money(d.minor)}</span>
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </section>

        <section className="card" aria-labelledby="who">
          <h3 id="who" style={{ marginBottom: '0.8rem' }}>
            {t('bud.whoPaid')}
          </h3>
          <p style={{ marginBottom: '0.8rem' }}>
            <span className="key">
              <i style={{ background: 'var(--sea)' }} />
              {t('bud.paid')}
            </span>
            <span className="key">
              <i style={{ background: 'var(--sun)' }} />
              {t('bud.share')}
            </span>
          </p>
          <div className="pair-bars">
            {bal.map((b) => (
              <div key={b.travellerId}>
                <div className="who">
                  <span>{nameOf(b.travellerId)}</span>
                  <span className="muted">
                    {money(b.paid)} / {money(b.share)}
                  </span>
                </div>
                <div className="tracks" aria-hidden="true">
                  <div className="t paid">
                    <span style={{ width: `${(b.paid / maxBar) * 100}%` }} />
                  </div>
                  <div className="t share">
                    <span style={{ width: `${(b.share / maxBar) * 100}%` }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
          <h3 style={{ margin: '1.2rem 0 0.6rem' }}>{t('bud.settle')}</h3>
          {transfers.length === 0 ? (
            <p className="muted">{t('bud.settled')}</p>
          ) : (
            <div className="stack" style={{ gap: '0.5rem' }}>
              {transfers.map((tr, i) => (
                <p key={i} className="transfer">
                  {t('bud.owes', { from: nameOf(tr.from), to: nameOf(tr.to), amount: money(tr.amountMinor) })}
                </p>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="card" aria-labelledby="exps">
        <h3 id="exps">{t('bud.expenses')}</h3>
        {expenses.length === 0 ? (
          <p className="muted" style={{ marginTop: '0.5rem' }}>{t('bud.empty')}</p>
        ) : (
          <ul className="exp-list">
            {expenses.map((e) => (
              <li className="exp" key={e.id}>
                <span className="sw" style={{ background: CATEGORY_COLORS[e.category] }} aria-hidden="true" />
                <div className="exp-main">
                  <strong>{e.title}</strong>
                  <p className="hint">
                    {t(`ecat.${e.category}`)} · {t('bud.paidByLine', { name: nameOf(e.paidBy), count: e.splitAmong.length })}
                  </p>
                </div>
                <span className="exp-amt">
                  {formatMoney(e.amountMinor, e.currency, locale)}
                  {e.currency !== cur ? <small className="muted" style={{ display: 'block', fontWeight: 500 }}>≈ {money(convertMinor(e.amountMinor, e.currency, cur))}</small> : null}
                </span>
                <button type="button" className="icon-btn" onClick={() => setModal({ editing: e })} aria-label={t('bud.edit', { name: e.title })}>
                  <Icon name="edit" />
                </button>
                <button type="button" className="icon-btn danger" onClick={() => del(e.id)} aria-label={t('bud.remove', { name: e.title })}>
                  <Icon name="trash" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="hint">{t('bud.ratesNote', { rate: String(RATES_TO_PLN.EUR).replace('.', lang === 'pl' ? ',' : '.') })}</p>

      <Modal open={modal !== null} title={modal?.editing ? t('bud.editTitle') : t('bud.newTitle')} onClose={() => setModal(null)}>
        {modal ? <ExpenseForm key={modal.editing?.id ?? 'new'} trip={trip} editing={modal.editing} onClose={() => setModal(null)} /> : null}
      </Modal>
    </div>
  );
}
