import { z } from 'zod';
import { CURRENCIES, EXPENSE_CATEGORIES, PACK_CATEGORIES, TRIP_TYPES } from './types';
import { isValidISO, tripDays } from './dates';
import { parseMoney } from './budget';
import type { Translate } from '../i18n';

/**
 * Form schemas are factories taking `t`, so validation messages follow the active language.
 * Money fields are strings in the form (what the user typed) and become minor units after parsing.
 */
export function tripSchema(t: Translate) {
  const date = z.string().refine(isValidISO, t('err.date'));
  return z
    .object({
      name: z.string().trim().min(2, t('err.min2')),
      destination: z.string().trim().min(2, t('err.min2')),
      startDate: date,
      endDate: date,
      type: z.enum(TRIP_TYPES),
      travellers: z
        .array(z.object({ id: z.string().optional(), name: z.string().trim().min(1, t('err.required')) }))
        .min(1, t('err.required'))
        .max(12, t('err.travellers')),
      budget: z
        .string()
        .trim()
        .refine((v) => v === '' || !Number.isNaN(parseMoney(v)), t('err.budget')),
    })
    .superRefine((v, ctx) => {
      if (isValidISO(v.startDate) && isValidISO(v.endDate)) {
        if (v.endDate < v.startDate) ctx.addIssue({ code: 'custom', path: ['endDate'], message: t('err.endBeforeStart') });
        else if (tripDays(v.startDate, v.endDate) > 90) ctx.addIssue({ code: 'custom', path: ['endDate'], message: t('err.tooLong') });
      }
    });
}
export type TripFormValues = z.infer<ReturnType<typeof tripSchema>>;

export function itemSchema(t: Translate) {
  return z.object({
    name: z.string().trim().min(1, t('err.required')),
    qty: z.string().refine((v) => /^\d{1,2}$/.test(v.trim()) && Number(v) >= 1, t('err.qty')),
    category: z.enum(PACK_CATEGORIES),
  });
}
export type ItemFormValues = z.infer<ReturnType<typeof itemSchema>>;

export function activitySchema(t: Translate) {
  return z.object({
    title: z.string().trim().min(1, t('err.required')),
    day: z.string().refine(isValidISO, t('err.date')),
    time: z.string().refine((v) => v === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(v), t('err.time')),
    note: z.string().max(500),
  });
}
export type ActivityFormValues = z.infer<ReturnType<typeof activitySchema>>;

export function expenseSchema(t: Translate) {
  return z.object({
    title: z.string().trim().min(1, t('err.required')),
    amount: z.string().refine((v) => {
      const n = parseMoney(v);
      return !Number.isNaN(n) && n > 0;
    }, t('err.amount')),
    currency: z.enum(CURRENCIES),
    category: z.enum(EXPENSE_CATEGORIES),
    paidBy: z.string().min(1, t('err.required')),
    splitAmong: z.array(z.string()).min(1, t('err.split')),
  });
}
export type ExpenseFormValues = z.infer<ReturnType<typeof expenseSchema>>;
