# Walizka

Planer podróży i asystent pakowania. Działa w całości w przeglądarce, offline, bez konta i bez serwera.

![Pulpit z podróżami](docs/screenshots/08-dashboard.png)

> **Inspiracja i pochodzenie kodu.** Inspirowane ćwiczeniami z kursu React; kod napisany od nowa.
> Tematyka (lista pakowania, kroki, odliczanie dat, fiszki, akordeon) pochodzi z ćwiczeń kursowych,
> ale ten projekt nie zawiera ani linii kodu kursu: architektura, model danych, logika domenowa,
> styl i testy powstały od zera.

> **Projekt portfolio.** To skończony przykład tego, jak buduję aplikacje front-endowe: typowany stan,
> logika domenowa oddzielona od UI, testy, dostępność, tryb offline i powtarzalny build. Nie jest
> produktem komercyjnym; dane pogodowe są przykładowe (patrz niżej), a kursy walut stałe.

## Funkcje

- **Podróże**: nazwa, cel, daty, podróżni, rodzaj (góry / morze / miasto / biznes), opcjonalny limit budżetu.
  Pulpit pokazuje "karteczki bagażowe" z odliczaniem (za N dni / trwa, dzień N / zakończona) i postępem pakowania.
- **Inteligentna lista pakowania**: szablon zależny od rodzaju wyjazdu i długości. Ilości skalują się z liczbą dni
  i osób (np. bielizna: 1 na dzień, ale nie więcej niż 8, bo w dłuższą podróż pierze się po drodze; apteczka: 1 na 6 osób).
  Kategorie, odhaczanie z postępem, przeciąganie (mysz, dotyk, klawiatura) oraz przyciski góra/dół,
  edycja ilości, własne pozycje, "uzupełnij z szablonu", kopiowanie, udostępnianie (Web Share) i wydruk.
  Zmiana dat lub liczby osób w podróży **przelicza** ilości z szablonu, ale nie rusza tych, które zmieniłeś ręcznie.
- **Plan dnia po dniu**: oś czasu z punktami (godzina, notatka), zmiana kolejności, przenoszenie między dniami przez edycję.
- **Budżet**: wydatki w PLN i EUR (stała tabela kursów demo, bez zapytań do sieci), kategorie, podział między osoby
  co do grosza, wykres kołowy, "kto zapłacił, a ile zużył", minimalna lista przelewów rozliczających, limit z paskiem.
- **Pogoda**: panel z **przykładowymi** danymi za interfejsem `WeatherProvider` (widoczny baner informuje, że to nie prawdziwa prognoza).
- **Offline-first PWA**: dane w IndexedDB (Dexie), service worker (Workbox), instalowalna, eksport i import JSON.
- **Wygląd**: jasny i ciemny motyw (z `prefers-color-scheme`), responsywny układ, mikrointerakcje
  (odhaczanie z animacją, pierścień postępu, pieczątka i konfetti po spakowaniu wszystkiego), szanuje `prefers-reduced-motion`.
- **Język**: interfejs po polsku z przełącznikiem na angielski (poprawne polskie liczby mnogie).

## Zrzuty ekranu

| Pakowanie | Plan | Budżet |
| --- | --- | --- |
| ![](docs/screenshots/04-packing.png) | ![](docs/screenshots/05-itinerary.png) | ![](docs/screenshots/06-budget.png) |

| Pogoda (dane przykładowe) | Ciemny motyw, EN | Mobile |
| --- | --- | --- |
| ![](docs/screenshots/07-weather.png) | ![](docs/screenshots/11-dashboard-en-dark.png) | ![](docs/screenshots/12-packing-mobile-dark.png) |

## Stos

React 19, TypeScript (strict), Vite 8, React Router (HashRouter), Zustand, Dexie (IndexedDB),
react-hook-form + zod, dnd-kit, vite-plugin-pwa (Workbox). Testy: Vitest + React Testing Library + fake-indexeddb;
E2E: playwright-core z systemowym Chrome; axe-core do kontroli dostępności.
Czcionki (Fraunces, Inter) są spakowane lokalnie przez `@fontsource`, więc aplikacja nie łączy się z żadnym CDN.

## Architektura

```
src/
  domain/    czysta logika, bez Reacta i bez I/O (łatwa do testowania)
    packing.ts   szablony, skalowanie ilości, przeliczanie po zmianie podróży
    budget.ts    grosze (liczby całkowite), kursy, podział, bilans, rozliczenie
    dates.ts     daty jako "RRRR-MM-DD" liczone w UTC (bez dryfu stref i DST)
    reorder.ts   przestawianie w grupie, wspólne dla pakowania i planu
    weather.ts   interfejs WeatherProvider + deterministyczny MockWeatherProvider
    schemas.ts   schematy zod formularzy (fabryki zależne od języka)
    backup.ts    schemat i walidacja pliku eksportu/importu
  db/        port Repo + adaptery: Dexie (produkcja), pamięć (testy)
  store/     Zustand: stan + akcje, zapis do Repo
  i18n/      słowniki pl/en (pl jest źródłem, en musi mieć te same klucze, pilnuje kompilator)
  components/ pages/   UI
```

Zasady, które to trzyma w ryzach:

- **Logika poza komponentami.** Komponent wywołuje akcję, akcja woła czystą funkcję z `domain/`.
  Dzięki temu cała matematyka (skalowanie, podział co do grosza, rozliczenia) ma testy bez DOM.
- **Port i adaptery.** Store zna tylko interfejs `Repo`. Produkcyjnie to Dexie, w testach pamięć,
  więc testy store nie dotykają przeglądarki.
- **Optymistyczny zapis.** Akcja najpierw zmienia stan w pamięci (UI reaguje od razu), potem w kolejce
  zapisuje do IndexedDB dokładnie zmienione wiersze. Błąd zapisu trafia do `persistError` i jest widoczny w UI.
- **Pieniądze to liczby całkowite** (grosze / eurocenty). Podział `splitEqual` zawsze sumuje się do kwoty,
  a reszta groszy trafia do pierwszych osób.

## Model danych

Cztery tabele w IndexedDB (`walizka`, wersja 1), powiązane przez `tripId`:

| Tabela | Pola (skrót) |
| --- | --- |
| `trips` | `id, name, destination, startDate, endDate, type, travellers[{id,name}], budgetMinor?, createdAt` |
| `items` | `id, tripId, name, category, qty, packed, order, templateKey?, qtyManual?` |
| `activities` | `id, tripId, day, time?, title, note?, order` |
| `expenses` | `id, tripId, title, category, amountMinor, currency (PLN/EUR), paidBy, splitAmong[], createdAt` |

`templateKey` łączy pozycję z szablonem (to pozwala przeliczać ilości), a `qtyManual` oznacza ręczną zmianę,
której automat nie nadpisuje. `order` jest wspólny dla całej podróży, ale liczy się tylko względem kategorii
(lub dnia w planie); przestawianie ponownie używa istniejących "slotów" `order`, więc zapisuje tylko zmienione wiersze.

Usunięcie podróżnego czyści go z podziałów wydatków (płatnik zastępczy: pierwszy podróżny), a skrócenie podróży
przesuwa punkty planu spoza zakresu na skrajne dni, więc nic nie ginie po cichu.

## Strategia offline

1. **Dane**: IndexedDB przez Dexie; po pierwszym uruchomieniu nic nie wymaga sieci.
2. **Kod i zasoby**: `vite-plugin-pwa` (tryb `generateSW`) tworzy service worker, który wstępnie cache'uje cały build
   (JS, CSS, czcionki, ikony) i serwuje `index.html` jako fallback nawigacji. `registerType: 'autoUpdate'`.
3. **Routing**: `HashRouter`, więc każdy adres jest obsługiwany przez jeden `index.html`; działa też na GitHub Pages bez przekierowań.
4. **Brak zależności zewnętrznych**: żadnych CDN, żadnych API, żadnych kluczy. Kursy walut są stałe, pogoda przykładowa.
5. **Kopia zapasowa**: Ustawienia, "Eksportuj do JSON" / "Importuj z JSON". Import jest walidowany schematem zod
   (zły plik jest odrzucany, wiersze wskazujące nieistniejącą podróż są pomijane) i zastępuje dane po potwierdzeniu.

Test E2E (`npm run e2e`) sprawdza to naprawdę: po załadowaniu przełącza kontekst przeglądarki w tryb offline,
przeładowuje stronę i weryfikuje, że podróże i odhaczone rzeczy są na miejscu.

## Pogoda: jak podłączyć prawdziwe API

Panel pogody używa wyłącznie interfejsu z `src/domain/weather.ts`:

```ts
interface WeatherProvider {
  readonly id: string;
  readonly isMock: boolean; // true => UI pokazuje baner "dane przykładowe"
  getForecast(q: { destination; startDate; endDate; type }): Promise<DayForecast[]>;
}
```

Domyślny `MockWeatherProvider` generuje deterministyczne dane z miejsca, daty i rodzaju wyjazdu (sezonowość + losowość
z ziarnem), więc ten sam wyjazd zawsze wygląda tak samo. Żeby podłączyć prawdziwą usługę:

1. Zaimplementuj `WeatherProvider` (np. dla Open-Meteo: geokodowanie nazwy miejsca, potem zapytanie o `daily`
   `temperature_2m_max,temperature_2m_min,precipitation_probability_max,weathercode,windspeed_10m_max`,
   mapowanie kodów WMO na `Condition`). Open-Meteo nie wymaga klucza; inne usługi wymagają, więc klucza **nie** wpisuj do repo,
   tylko wstrzykuj przez zmienną `import.meta.env.VITE_...` ustawianą w CI.
2. Ustaw `isMock = false` i zwróć swoją instancję w `src/domain/weather-provider.ts`: to jedyne miejsce wyboru.
3. Dodaj reguły runtime caching w `vite.config.ts` (`workbox.runtimeCaching`), jeśli prognoza ma być dostępna offline.

Reszta UI (karty dni, wskazówki do pakowania) nie wymaga zmian.

## Dostępność

- Nawigacja klawiaturą, widoczny fokus, link "przejdź do treści", fokus na treści po zmianie widoku.
- Przeciąganie ma **dwie alternatywy**: obsługę klawiaturą (Spacja podnosi, strzałki przesuwają, Spacja upuszcza,
  Escape anuluje) z komunikatami dla czytników ekranu po polsku/angielsku oraz zwykłe przyciski "wyżej / niżej" (WCAG 2.5.7).
- Formularze: etykiety, `aria-invalid`, komunikaty błędów powiązane przez `aria-describedby` i `role="alert"`.
- Okna dialogowe na natywnym `<dialog>` (pułapka fokusu, Escape, odcięcie tła).
- Kontrast kolorów w obu motywach i `prefers-reduced-motion` respektowane.
- Skrypt E2E uruchamia **axe-core** (reguły WCAG 2.0/2.1 A i AA, w tym kontrast) na głównych widokach, w tym w ciemnym motywie.
  Automat nie zastępuje testów z czytnikiem ekranu; takich testów ręcznych nie robiłem.

## Uruchomienie

Wymagania: Node 24+ i npm.

```bash
npm install
npm run dev          # serwer deweloperski
npm run build        # tsc + build produkcyjny do dist/
npm run preview      # podgląd builda
```

### Testy i kontrole

```bash
npm run typecheck    # tsc, tryb strict
npm run lint         # ESLint (typescript-eslint, react-hooks)
npm test             # Vitest + React Testing Library
npm run check        # wszystko powyżej + build
npm run build && npm run e2e   # smoke E2E + axe + zrzuty ekranu (docs/screenshots)
```

`npm run e2e` korzysta z `playwright-core` i systemowego Chrome (`/usr/bin/google-chrome`); nie pobiera przeglądarek.
Jeśli Chrome jest gdzie indziej, zmień `executablePath` w `e2e/smoke.mjs`.

Pokrycie testami: skalowanie i przeliczanie list pakowania, podział kwot i rozliczenia, daty, przestawianie,
generator pogody, kopia zapasowa, store (z pamięcią i z prawdziwym adapterem Dexie na fake-indexeddb),
walidacja formularzy, mnożniki liczby mnogiej oraz kluczowe widoki (pulpit, formularz, pakowanie, budżet, pogoda, usuwanie).

### Wdrożenie na GitHub Pages

Build jest w pełni statyczny. W `.github/workflows/deploy.yml` jest gotowy workflow (build z
`BASE_PATH=/<nazwa-repo>/`, publikacja katalogu `dist`). Ręcznie:

```bash
BASE_PATH=/walizka/ npm run build   # wartość = ścieżka, pod którą stoi strona
# zawartość dist/ wystaw dowolnym hostingiem statycznym
```

Zmienna `BASE_PATH` ustawia `base` Vite oraz `scope` i `start_url` manifestu PWA.

## Znane ograniczenia

- Pogoda jest przykładowa; kursy walut stałe (EUR = 4,25 PLN); są tylko dwie waluty.
- Brak synchronizacji między urządzeniami (dane są lokalne; służy do tego eksport/import).
- Przeciąganie działa w obrębie jednej kategorii (lub jednego dnia planu); przeniesienie punktu planu na inny dzień robi się w edycji.
- Szablony pakowania są uproszczone i nie uwzględniają pogody ani celu poza rodzajem wyjazdu.
- Nazwy pozycji z szablonu zapisują się w języku obowiązującym w chwili tworzenia podróży (to dane użytkownika, nie tłumaczy się ich później).
- Test dostępności jest automatyczny (axe), bez ręcznego testu z czytnikiem ekranu.

## Licencja

MIT, patrz [LICENSE](LICENSE).

---

# English summary

**Walizka** ("suitcase" in Polish) is an offline-first trip planner and packing assistant, built as a portfolio
piece with React 19, strict TypeScript and Vite. The UI is Polish with an English toggle.

- **Trips** with countdowns; **smart packing lists** generated from the trip type, length and group size
  (quantities scale and rescale when the trip changes, manual edits are preserved), drag-and-drop reordering
  with keyboard and button alternatives, progress, copy/share/print.
- **Day-by-day itinerary**, **budget** in PLN/EUR with a fixed demo exchange table, integer-cent splitting between
  travellers, settlement suggestions and charts, and a **weather panel** with clearly mocked data behind a
  `WeatherProvider` interface (see "Pogoda: jak podłączyć prawdziwe API").
- **Architecture**: pure domain logic in `src/domain`, a Zustand store that talks to a `Repo` port
  (Dexie/IndexedDB in production, in-memory in tests), react-hook-form + zod forms, a Workbox service worker for offline use,
  JSON export/import with schema validation.
- **Quality**: Vitest + React Testing Library unit/component tests, a Playwright (system Chrome) smoke test covering
  create trip, packing, expenses and offline reload, plus axe-core WCAG A/AA checks.
- **Honest note**: inspired by exercises from a React course; all code was written from scratch. Weather data is sample data,
  exchange rates are fixed, and there is no multi-device sync.

Run it: `npm install && npm run dev`. Check everything: `npm run check && npm run build && npm run e2e`.
Static build; deploy workflow for GitHub Pages included (not pushed anywhere). License: MIT.
