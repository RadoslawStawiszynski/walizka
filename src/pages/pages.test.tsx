import { describe, expect, it, beforeEach } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp, EMPTY } from '../test/render';
import { buildDemo } from '../domain/demo';
import { useWalizka } from '../store';
import { translate } from '../i18n';
import type { Snapshot } from '../domain/types';

let demo: Snapshot;
beforeEach(() => {
  demo = buildDemo('pl', '2026-06-01', 1000);
});

describe('i18n', () => {
  it('uses Polish plural forms', () => {
    expect(translate('pl', 'days', { count: 1 })).toBe('1 dzień');
    expect(translate('pl', 'days', { count: 3 })).toBe('3 dni');
    expect(translate('pl', 'days', { count: 5 })).toBe('5 dni');
    expect(translate('pl', 'people', { count: 2 })).toBe('2 osoby');
    expect(translate('pl', 'people', { count: 5 })).toBe('5 osób');
    expect(translate('en', 'people', { count: 1 })).toBe('1 person');
  });
  it('interpolates params and falls back to the key', () => {
    expect(translate('en', 'pack.progress', { packed: 2, total: 9 })).toBe('Packed 2 of 9');
    // @ts-expect-error unknown key on purpose
    expect(translate('en', 'no.such.key')).toBe('no.such.key');
  });
});

describe('Dashboard', () => {
  it('shows the empty state and can load sample data', async () => {
    const user = userEvent.setup();
    renderApp('/');
    expect(screen.getByText('Walizka jest jeszcze pusta')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Wczytaj dane przykładowe' }));
    expect(await screen.findByRole('link', { name: /Lizbona na luzie/ })).toBeInTheDocument();
    expect(useWalizka.getState().trips).toHaveLength(3);
  });

  it('renders trips with packing progress', () => {
    renderApp('/', { data: demo });
    const card = screen.getByRole('link', { name: /Chorwackie wakacje/ });
    expect(within(card).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
  });
});

describe('TripForm', () => {
  it('validates fields with localized messages and blocks submit', async () => {
    const user = userEvent.setup();
    renderApp('/trips/new');
    await user.clear(screen.getByLabelText('Podróżny 1'));
    await user.click(screen.getByRole('button', { name: 'Utwórz podróż' }));
    expect((await screen.findAllByText('Wpisz co najmniej 2 znaki')).length).toBe(2);
    expect(screen.getByText('To pole jest wymagane')).toBeInTheDocument();
    expect(useWalizka.getState().trips).toHaveLength(0);
  });

  it('rejects an end date before the start date', async () => {
    const user = userEvent.setup();
    renderApp('/trips/new', { lang: 'en' });
    await user.type(screen.getByLabelText('Trip name'), 'Rome');
    await user.type(screen.getByLabelText('Destination'), 'Rome');
    await user.clear(screen.getByLabelText('Start'));
    await user.type(screen.getByLabelText('Start'), '2026-08-10');
    await user.clear(screen.getByLabelText('End'));
    await user.type(screen.getByLabelText('End'), '2026-08-05');
    await user.click(screen.getByRole('button', { name: 'Create trip' }));
    expect(await screen.findByText('The end cannot be before the start')).toBeInTheDocument();
  });

  it('creates a trip and lands on its generated packing list', async () => {
    const user = userEvent.setup();
    renderApp('/trips/new');
    await user.type(screen.getByLabelText('Nazwa podróży'), 'Rzym');
    await user.type(screen.getByLabelText('Cel podróży'), 'Rzym');
    await user.click(screen.getByText('Biznes'));
    await user.click(screen.getByRole('button', { name: 'Utwórz podróż' }));
    expect(await screen.findByRole('heading', { name: 'Rzym' })).toBeInTheDocument();
    expect(await screen.findByText('Garnitur / żakiet')).toBeInTheDocument();
    expect(useWalizka.getState().trips[0].type).toBe('business');
  });
});

describe('TripForm (edit)', () => {
  it('prefills the form and rescales the packing list after adding a traveller', async () => {
    const user = userEvent.setup();
    const trip = demo.trips[0];
    renderApp(`/trips/${trip.id}/edit`, { data: demo });
    expect(screen.getByLabelText('Nazwa podróży')).toHaveValue(trip.name);
    const underwear = demo.items.find((i) => i.tripId === trip.id && i.templateKey === 'underwear')!;
    await user.click(screen.getByRole('button', { name: 'Dodaj osobę' }));
    await user.type(screen.getByLabelText('Podróżny 3'), 'Kuba');
    await user.click(screen.getByRole('button', { name: 'Zapisz' }));
    await waitFor(() => expect(useWalizka.getState().trips[0].travellers).toHaveLength(3));
    expect(useWalizka.getState().items.find((i) => i.id === underwear.id)!.qty).toBe(underwear.qty / 2 * 3);
  });
});

describe('Packing page', () => {
  const tripId = () => demo.trips[0].id;

  it('checking an item updates the progress text', async () => {
    const user = userEvent.setup();
    renderApp(`/trips/${tripId()}/packing`, { data: demo });
    const total = demo.items.filter((i) => i.tripId === tripId()).length;
    const packedBefore = demo.items.filter((i) => i.tripId === tripId() && i.packed).length;
    expect(screen.getByText(`Spakowano ${packedBefore} z ${total}`)).toBeInTheDocument();
    const unpacked = demo.items.find((i) => i.tripId === tripId() && !i.packed)!;
    await user.click(screen.getByLabelText(`Spakowane: ${unpacked.name}`));
    expect(screen.getByText(`Spakowano ${packedBefore + 1} z ${total}`)).toBeInTheDocument();
  });

  it('adds a custom item and validates the quantity', async () => {
    const user = userEvent.setup();
    renderApp(`/trips/${tripId()}/packing`, { data: demo });
    await user.click(screen.getByRole('button', { name: 'Dodaj' }));
    expect(await screen.findByText('To pole jest wymagane')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Nowa rzecz'), 'Termos');
    await user.clear(screen.getByLabelText('Ilość'));
    await user.type(screen.getByLabelText('Ilość'), '0');
    await user.click(screen.getByRole('button', { name: 'Dodaj' }));
    expect(await screen.findByText('Ilość: liczba od 1 do 99')).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Ilość'));
    await user.type(screen.getByLabelText('Ilość'), '2');
    await user.click(screen.getByRole('button', { name: 'Dodaj' }));
    expect(await screen.findByText('Termos')).toBeInTheDocument();
    expect(useWalizka.getState().items.find((i) => i.name === 'Termos')?.qty).toBe(2);
  });

  it('reorders with the button alternative to dragging', async () => {
    const user = userEvent.setup();
    renderApp(`/trips/${tripId()}/packing`, { data: demo });
    const docs = demo.items.filter((i) => i.tripId === tripId() && i.category === 'documents').sort((a, b) => a.order - b.order);
    await user.click(screen.getByRole('button', { name: `Przesuń niżej: ${docs[0].name}` }));
    const names = within(screen.getByRole('region', { name: 'Dokumenty i pieniądze' })).getAllByRole('checkbox').map((c) => c.getAttribute('aria-label'));
    expect(names[1]).toBe(`Spakowane: ${docs[0].name}`);
  });

  it('editing a quantity marks it manual', async () => {
    const user = userEvent.setup();
    renderApp(`/trips/${tripId()}/packing`, { data: demo });
    const target = demo.items.find((i) => i.tripId === tripId() && i.templateKey === 'underwear')!;
    const input = screen.getByLabelText(`Ilość: ${target.name}`, { exact: true });
    await user.clear(input);
    await user.type(input, '12{Enter}');
    await waitFor(() => expect(useWalizka.getState().items.find((i) => i.id === target.id)).toMatchObject({ qty: 12, qtyManual: true }));
  });
});

describe('Budget page', () => {
  it('adds a mixed-currency expense and updates totals and settlement', async () => {
    const user = userEvent.setup();
    const trip = demo.trips[0];
    renderApp(`/trips/${trip.id}/budget`, { data: { ...demo, expenses: [] } });
    expect(await screen.findByText('Brak wydatków. Dodaj pierwszy.')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Dodaj wydatek' })[0]);
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Na co?'), 'Obiad');
    await user.type(within(dialog).getByLabelText('Kwota'), '100');
    await user.selectOptions(within(dialog).getByLabelText('Waluta'), 'EUR');
    await user.click(within(dialog).getByRole('button', { name: 'Zapisz' }));
    await waitFor(() => expect(screen.getByTestId('total').textContent).toMatch(/425,00/));
    expect(screen.getByText(/Przelew: Ola → Radek|Przelew: Radek → Ola/)).toBeInTheDocument();
  });

  it('validates the amount and the split selection', async () => {
    const user = userEvent.setup();
    const trip = demo.trips[0];
    renderApp(`/trips/${trip.id}/budget`, { data: { ...demo, expenses: [] } });
    await user.click((await screen.findAllByRole('button', { name: 'Dodaj wydatek' }))[0]);
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Zapisz' }));
    expect(await within(dialog).findByText(/Podaj kwotę większą od zera/)).toBeInTheDocument();
    await user.click(within(dialog).getByLabelText('Radek'));
    await user.click(within(dialog).getByLabelText('Ola'));
    expect(await within(dialog).findByText('Wybierz co najmniej jedną osobę')).toBeInTheDocument();
  });
});

describe('Weather page', () => {
  it('shows the mock banner and a forecast per day', async () => {
    const trip = demo.trips[0];
    renderApp(`/trips/${trip.id}/weather`, { data: demo });
    expect(await screen.findByText(/Dane przykładowe/)).toBeInTheDocument();
    expect(await screen.findAllByText(/^Opady:/)).toHaveLength(4);
  });
});

describe('Trip layout', () => {
  it('deletes a trip after confirmation', async () => {
    const user = userEvent.setup();
    renderApp(`/trips/${demo.trips[0].id}/packing`, { data: demo });
    await user.click(screen.getByRole('button', { name: 'Usuń podróż' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Usuń' }));
    await waitFor(() => expect(useWalizka.getState().trips).toHaveLength(2));
    expect(useWalizka.getState().items.some((i) => i.tripId === demo.trips[0].id)).toBe(false);
  });

  it('shows a not-found message for an unknown trip', () => {
    renderApp('/trips/nope/packing', { data: EMPTY });
    expect(screen.getByText('Nie znaleziono tej podróży.')).toBeInTheDocument();
  });
});
