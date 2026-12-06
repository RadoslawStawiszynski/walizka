import type { Lang, PackCategory, PackingItem, TripType } from './types';
import { PACK_CATEGORIES } from './types';
import { newId } from './ids';

/** How many of an item are needed, before scaling by the number of travellers. */
export type Qty =
  | { kind: 'fixed'; n: number }
  /** `ratio` items per day, rounded up, clamped to [min, max]. Models laundry: you do not pack 14 pairs of socks for 14 days. */
  | { kind: 'perDay'; ratio: number; min?: number; max?: number };

export interface TemplateItem {
  key: string;
  category: PackCategory;
  names: Record<Lang, string>;
  qty: Qty;
  /** `each` = every traveller needs their own. `trip` = shared; `per` travellers share one (default: one for everybody). */
  scope: 'each' | 'trip';
  per?: number;
  /** Only for these trip types. Undefined = all types. */
  types?: TripType[];
  /** Only when the trip is at least / at most this many days. */
  minDays?: number;
  maxDays?: number;
}

const each = (n: number): Pick<TemplateItem, 'qty' | 'scope'> => ({ qty: { kind: 'fixed', n }, scope: 'each' });
const shared = (n = 1, per?: number): Pick<TemplateItem, 'qty' | 'scope' | 'per'> => ({ qty: { kind: 'fixed', n }, scope: 'trip', per });
const daily = (ratio: number, min = 1, max?: number): Pick<TemplateItem, 'qty' | 'scope'> => ({ qty: { kind: 'perDay', ratio, min, max }, scope: 'each' });

export const TEMPLATE: TemplateItem[] = [
  // documents
  { key: 'id', category: 'documents', names: { pl: 'Dowód osobisty / paszport', en: 'ID card / passport' }, ...each(1) },
  { key: 'tickets', category: 'documents', names: { pl: 'Bilety i rezerwacje', en: 'Tickets and bookings' }, ...shared(1) },
  { key: 'insurance', category: 'documents', names: { pl: 'Ubezpieczenie podróżne (EKUZ)', en: 'Travel insurance (EHIC)' }, ...each(1) },
  { key: 'wallet', category: 'documents', names: { pl: 'Portfel i karty płatnicze', en: 'Wallet and payment cards' }, ...each(1) },
  { key: 'cash', category: 'documents', names: { pl: 'Gotówka na drobne wydatki', en: 'Cash for small expenses' }, ...shared(1) },

  // clothes (perDay)
  { key: 'underwear', category: 'clothes', names: { pl: 'Bielizna', en: 'Underwear' }, ...daily(1, 2, 8) },
  { key: 'socks', category: 'clothes', names: { pl: 'Skarpetki', en: 'Socks' }, ...daily(1, 2, 8) },
  { key: 'tshirts', category: 'clothes', names: { pl: 'Koszulki', en: 'T-shirts' }, ...daily(0.8, 2, 7), types: ['mountains', 'sea', 'city'] },
  { key: 'shirts', category: 'clothes', names: { pl: 'Koszule', en: 'Dress shirts' }, ...daily(0.6, 2, 5), types: ['business'] },
  { key: 'trousers', category: 'clothes', names: { pl: 'Spodnie', en: 'Trousers' }, ...daily(0.35, 1, 3), types: ['mountains', 'city', 'business'] },
  { key: 'shorts', category: 'clothes', names: { pl: 'Szorty', en: 'Shorts' }, ...daily(0.35, 1, 3), types: ['sea'] },
  { key: 'pyjamas', category: 'clothes', names: { pl: 'Piżama', en: 'Pyjamas' }, ...each(1) },
  { key: 'sweater', category: 'clothes', names: { pl: 'Bluza / sweter', en: 'Hoodie / sweater' }, ...each(1) },
  { key: 'jacket', category: 'clothes', names: { pl: 'Kurtka przeciwdeszczowa', en: 'Rain jacket' }, ...each(1), types: ['mountains', 'city'] },
  { key: 'fleece', category: 'clothes', names: { pl: 'Polar', en: 'Fleece' }, ...each(1), types: ['mountains'] },
  { key: 'thermal', category: 'clothes', names: { pl: 'Bielizna termoaktywna', en: 'Thermal base layer' }, ...each(2), types: ['mountains'], minDays: 3 },
  { key: 'hiking-socks', category: 'clothes', names: { pl: 'Skarpety trekkingowe', en: 'Hiking socks' }, ...daily(0.6, 2, 5), types: ['mountains'] },
  { key: 'swimwear', category: 'clothes', names: { pl: 'Strój kąpielowy', en: 'Swimwear' }, ...daily(0.35, 1, 3), types: ['sea'] },
  { key: 'hat', category: 'clothes', names: { pl: 'Czapka z daszkiem / kapelusz', en: 'Cap / sun hat' }, ...each(1), types: ['sea', 'mountains'] },
  { key: 'sandals', category: 'clothes', names: { pl: 'Sandały / klapki', en: 'Sandals / flip-flops' }, ...each(1), types: ['sea'] },
  { key: 'boots', category: 'clothes', names: { pl: 'Buty trekkingowe', en: 'Hiking boots' }, ...each(1), types: ['mountains'] },
  { key: 'walking-shoes', category: 'clothes', names: { pl: 'Wygodne buty do chodzenia', en: 'Comfortable walking shoes' }, ...each(1), types: ['city', 'sea'] },
  { key: 'formal-shoes', category: 'clothes', names: { pl: 'Buty eleganckie', en: 'Formal shoes' }, ...each(1), types: ['business'] },
  { key: 'suit', category: 'clothes', names: { pl: 'Garnitur / żakiet', en: 'Suit / blazer' }, ...each(1), types: ['business'] },
  { key: 'tie', category: 'clothes', names: { pl: 'Krawat / apaszka', en: 'Tie / scarf' }, ...each(1), types: ['business'] },

  // toiletries
  { key: 'toothbrush', category: 'toiletries', names: { pl: 'Szczoteczka i pasta do zębów', en: 'Toothbrush and toothpaste' }, ...each(1) },
  { key: 'deodorant', category: 'toiletries', names: { pl: 'Dezodorant', en: 'Deodorant' }, ...each(1) },
  { key: 'shampoo', category: 'toiletries', names: { pl: 'Szampon i żel pod prysznic', en: 'Shampoo and shower gel' }, ...shared(1, 2) },
  { key: 'towel', category: 'toiletries', names: { pl: 'Ręcznik szybkoschnący', en: 'Quick-dry towel' }, ...each(1), types: ['mountains', 'sea'] },
  { key: 'beach-towel', category: 'toiletries', names: { pl: 'Ręcznik plażowy', en: 'Beach towel' }, ...each(1), types: ['sea'] },
  { key: 'sunscreen', category: 'toiletries', names: { pl: 'Krem z filtrem SPF 50', en: 'SPF 50 sunscreen' }, ...shared(1, 2), types: ['sea', 'mountains'] },
  { key: 'razor', category: 'toiletries', names: { pl: 'Maszynka do golenia', en: 'Razor' }, ...shared(1, 2), types: ['business'] },

  // health
  { key: 'firstaid', category: 'health', names: { pl: 'Apteczka podstawowa', en: 'Basic first-aid kit' }, ...shared(1, 6) },
  { key: 'meds', category: 'health', names: { pl: 'Leki osobiste', en: 'Personal medication' }, ...each(1) },
  { key: 'plasters', category: 'health', names: { pl: 'Plastry na pęcherze', en: 'Blister plasters' }, ...shared(1, 3), types: ['mountains'] },
  { key: 'insect', category: 'health', names: { pl: 'Środek na komary i kleszcze', en: 'Mosquito and tick repellent' }, ...shared(1, 4), types: ['mountains', 'sea'] },

  // electronics
  { key: 'phone', category: 'electronics', names: { pl: 'Telefon i ładowarka', en: 'Phone and charger' }, ...each(1) },
  { key: 'powerbank', category: 'electronics', names: { pl: 'Powerbank', en: 'Power bank' }, ...shared(1, 3) },
  { key: 'adapter', category: 'electronics', names: { pl: 'Przejściówka do gniazdka', en: 'Plug adapter' }, ...shared(1, 4), minDays: 1 },
  { key: 'laptop', category: 'electronics', names: { pl: 'Laptop i zasilacz', en: 'Laptop and charger' }, ...each(1), types: ['business'] },
  { key: 'headphones', category: 'electronics', names: { pl: 'Słuchawki', en: 'Headphones' }, ...each(1) },
  { key: 'camera', category: 'electronics', names: { pl: 'Aparat / kamera sportowa', en: 'Camera / action cam' }, ...shared(1, 6), types: ['mountains', 'sea', 'city'] },

  // gear
  { key: 'backpack', category: 'gear', names: { pl: 'Plecak dzienny', en: 'Day backpack' }, ...each(1), types: ['mountains', 'city'] },
  { key: 'bottle', category: 'gear', names: { pl: 'Bidon / butelka na wodę', en: 'Water bottle' }, ...each(1), types: ['mountains', 'sea', 'city'] },
  { key: 'map', category: 'gear', names: { pl: 'Mapa i latarka czołowa', en: 'Map and headlamp' }, ...shared(1, 3), types: ['mountains'] },
  { key: 'poles', category: 'gear', names: { pl: 'Kijki trekkingowe', en: 'Trekking poles' }, ...each(1), types: ['mountains'], minDays: 3 },
  { key: 'sunglasses', category: 'gear', names: { pl: 'Okulary przeciwsłoneczne', en: 'Sunglasses' }, ...each(1), types: ['sea', 'mountains', 'city'] },
  { key: 'beachbag', category: 'gear', names: { pl: 'Torba plażowa', en: 'Beach bag' }, ...shared(1, 3), types: ['sea'] },
  { key: 'snorkel', category: 'gear', names: { pl: 'Maska i rurka do snorkelingu', en: 'Snorkel set' }, ...each(1), types: ['sea'], minDays: 4 },
  { key: 'umbrella', category: 'gear', names: { pl: 'Mała parasolka', en: 'Compact umbrella' }, ...shared(1, 2), types: ['city', 'business'] },
  { key: 'notebook', category: 'gear', names: { pl: 'Notes i długopis', en: 'Notebook and pen' }, ...each(1), types: ['business'] },
  { key: 'cards', category: 'gear', names: { pl: 'Wizytówki', en: 'Business cards' }, ...each(1), types: ['business'] },

  // other
  { key: 'snacks', category: 'other', names: { pl: 'Przekąski na drogę', en: 'Snacks for the road' }, ...shared(1, 2) },
  { key: 'laundry-bag', category: 'other', names: { pl: 'Worek na brudne rzeczy', en: 'Laundry bag' }, ...shared(1, 2), minDays: 5 },
  { key: 'detergent', category: 'other', names: { pl: 'Saszetki z proszkiem do prania', en: 'Travel detergent sachets' }, ...shared(1, 4), minDays: 8 },
  { key: 'book', category: 'other', names: { pl: 'Książka / e-czytnik', en: 'Book / e-reader' }, ...each(1), minDays: 3 },
];

export interface PackingParams {
  type: TripType;
  days: number;
  travellers: number;
}

export function appliesTo(item: TemplateItem, p: PackingParams): boolean {
  if (item.types && !item.types.includes(p.type)) return false;
  if (item.minDays !== undefined && p.days < item.minDays) return false;
  if (item.maxDays !== undefined && p.days > item.maxDays) return false;
  return true;
}

/** Total quantity of one template item for the whole group. */
export function computeQty(item: TemplateItem, p: PackingParams): number {
  const days = Math.max(1, Math.floor(p.days));
  const people = Math.max(1, Math.floor(p.travellers));
  let perUnit: number;
  if (item.qty.kind === 'fixed') {
    perUnit = item.qty.n;
  } else {
    const { ratio, min = 1, max = Number.POSITIVE_INFINITY } = item.qty;
    perUnit = Math.min(max, Math.max(min, Math.ceil(days * ratio - 1e-9)));
  }
  if (item.scope === 'each') return perUnit * people;
  const groups = Math.ceil(people / Math.max(1, item.per ?? people));
  return perUnit * groups;
}

export function generatePackingList(tripId: string, p: PackingParams, lang: Lang, startOrder = 0): PackingItem[] {
  const out: PackingItem[] = [];
  let order = startOrder;
  for (const cat of PACK_CATEGORIES) {
    for (const t of TEMPLATE) {
      if (t.category !== cat || !appliesTo(t, p)) continue;
      out.push({
        id: newId(),
        tripId,
        name: t.names[lang],
        category: t.category,
        qty: computeQty(t, p),
        packed: false,
        order: order++,
        templateKey: t.key,
      });
    }
  }
  return out;
}

const byKey = new Map(TEMPLATE.map((t) => [t.key, t]));

/**
 * Recompute quantities after the trip changed (dates, travellers, type).
 * Manually edited items are left alone. Items that no longer apply are kept only if the
 * user has already packed them, so progress is never silently lost.
 */
export function rescaleItems(items: readonly PackingItem[], p: PackingParams): { updated: PackingItem[]; removedIds: string[] } {
  const updated: PackingItem[] = [];
  const removedIds: string[] = [];
  for (const it of items) {
    const t = it.templateKey ? byKey.get(it.templateKey) : undefined;
    if (!t || it.qtyManual) continue;
    if (!appliesTo(t, p)) {
      if (!it.packed) removedIds.push(it.id);
      continue;
    }
    const qty = computeQty(t, p);
    if (qty !== it.qty) updated.push({ ...it, qty });
  }
  return { updated, removedIds };
}

/** Template items that apply to the trip but are missing from the list (matched by key). */
export function missingTemplateItems(tripId: string, existing: readonly PackingItem[], p: PackingParams, lang: Lang): PackingItem[] {
  const have = new Set(existing.filter((i) => i.templateKey).map((i) => i.templateKey));
  const maxOrder = existing.reduce((m, i) => Math.max(m, i.order), -1);
  return generatePackingList(tripId, p, lang, maxOrder + 1).filter((i) => !have.has(i.templateKey));
}

export function packingProgress(items: readonly PackingItem[]): { packed: number; total: number; ratio: number } {
  const total = items.length;
  const packed = items.filter((i) => i.packed).length;
  return { packed, total, ratio: total === 0 ? 0 : packed / total };
}

export function groupByCategory(items: readonly PackingItem[]): { category: PackCategory; items: PackingItem[] }[] {
  return PACK_CATEGORIES.map((category) => ({
    category,
    items: items.filter((i) => i.category === category).sort((a, b) => a.order - b.order),
  })).filter((g) => g.items.length > 0);
}

/** Plain-text list for sharing / clipboard. */
export function packingToText(title: string, items: readonly PackingItem[], catLabel: (c: PackCategory) => string): string {
  const lines = [title, ''];
  for (const g of groupByCategory(items)) {
    lines.push(catLabel(g.category).toUpperCase());
    for (const i of g.items) lines.push(`[${i.packed ? 'x' : ' '}] ${i.name}${i.qty > 1 ? ` x${i.qty}` : ''}`);
    lines.push('');
  }
  return lines.join('\n').trimEnd() + '\n';
}
