import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { apiErrorMessage } from '../api/client';
import { useLanguage } from '../lib/i18n.jsx';
import { Badge, Button, Input, Select, Alert, PageLoader, EmptyState } from '../components/ui.jsx';

const CABINS = [
  { value: '', labelKey: 'flights.cabin_any' },
  { value: 'economy', labelKey: 'flights.cabin_economy' },
  { value: 'business', labelKey: 'flights.cabin_business' },
  { value: 'first', labelKey: 'flights.cabin_first' },
];

const POPULAR_ROUTES = [
  { origin: 'DAR', destination: 'ZNZ', labelKey: 'flights.route_dar_znz' },
  { origin: 'DAR', destination: 'JRO', labelKey: 'flights.route_dar_jro' },
  { origin: 'JRO', destination: 'ZNZ', labelKey: 'flights.route_jro_znz' },
];

const EMPTY_FORM = { origin: '', destination: '', departureDate: '', cabin: '', maxPrice: '' };
const PAGE_SIZE = 10;

const MIN_DEPARTURE_DATE = (() => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
})();

const formatDate = (date) => {
  if (!date) return '';
  const parsed = new Date(`${String(date).slice(0, 10)}T12:00:00`);
  return Number.isNaN(parsed.getTime())
    ? String(date).slice(0, 10)
    : parsed.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
};

function PlaneIcon({ className = '' }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none">
      <path d="m3 11 18-8-7 18-3-7-8-3Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
      <path d="m11 14 5-5" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
    </svg>
  );
}

function SwapIcon() {
  return (
    <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none">
      <path d="M7 7h13l-3-3M17 17H4l3 3" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
    </svg>
  );
}

function FlightCard({ flight, t }) {
  const airline = flight.airline || flight.flightNumber || 'Flight';
  const airlineMark = airline
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();
  const cabinKey = `flights.cabin_${flight.cabin || 'economy'}`;

  return (
    <article className="overflow-hidden rounded-3xl border border-line bg-white shadow-soft transition duration-200 hover:-translate-y-0.5 hover:shadow-card">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_230px]">
        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-navy/5 text-sm font-bold tracking-wide text-navy">
              {airlineMark}
            </span>
            <div className="min-w-0">
              <p className="truncate font-semibold text-heading">{airline}</p>
              <p className="text-xs text-muted">{flight.flightNumber}</p>
            </div>
            <Badge tone="teal">{t(cabinKey, flight.cabin || t('flights.cabin_economy'))}</Badge>
            {flight.available === false && <Badge tone="danger">{t('flights.unavailable')}</Badge>}
          </div>

          <div className="mt-6 grid grid-cols-[1fr_minmax(90px,0.8fr)_1fr] items-center gap-2 sm:gap-5">
            <div>
              <p className="font-display text-2xl font-bold tracking-tight text-heading sm:text-3xl">
                {flight.departure?.time || '--:--'}
              </p>
              <p className="mt-1 text-sm font-semibold text-charcoal">{flight.departure?.airport || '—'}</p>
              {flight.departure?.city && flight.departure.city !== flight.departure.airport && (
                <p className="text-xs text-muted">{flight.departure.city}</p>
              )}
            </div>

            <div className="px-1 text-center">
              <p className="mb-2 text-xs font-medium text-muted">{flight.duration || '—'}</p>
              <div className="relative flex items-center">
                <span className="h-2 w-2 rounded-full border-2 border-teal bg-white" />
                <span className="h-px flex-1 border-t border-dashed border-line" />
                <PlaneIcon className="mx-1 h-4 w-4 shrink-0 rotate-90 text-teal" />
                <span className="h-px flex-1 border-t border-dashed border-line" />
                <span className="h-2 w-2 rounded-full bg-teal" />
              </div>
              <p className="mt-2 truncate text-[11px] font-medium text-muted">
                {flight.stopsText || t('flights.nonstop')}
              </p>
            </div>

            <div className="text-right">
              <p className="font-display text-2xl font-bold tracking-tight text-heading sm:text-3xl">
                {flight.arrival?.time || '--:--'}
              </p>
              <p className="mt-1 text-sm font-semibold text-charcoal">{flight.arrival?.airport || '—'}</p>
              {flight.arrival?.city && flight.arrival.city !== flight.arrival.airport && (
                <p className="text-xs text-muted">{flight.arrival.city}</p>
              )}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line/70 pt-4 text-xs text-muted">
            <span>{formatDate(flight.departure?.date)}</span>
            {flight.baggage && <span>{t('flights.baggage')} {flight.baggage}</span>}
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-line bg-ivory/70 px-5 py-4 lg:flex-col lg:items-end lg:justify-center lg:border-l lg:border-t-0 lg:px-6">
          <div className="lg:text-right">
            <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted">{t('flights.fare_label')}</p>
            <p className="mt-1 whitespace-nowrap font-display text-2xl font-bold text-teal-dark">
              {flight.currency || 'TZS'} {Number(flight.price || 0).toLocaleString()}
            </p>
          </div>
          <p className="text-right text-xs text-muted">{t('flights.search_only')}</p>
        </div>
      </div>
    </article>
  );
}

export default function Flights() {
  const { t } = useLanguage();
  const [form, setForm] = useState(EMPTY_FORM);
  const [filters, setFilters] = useState(EMPTY_FORM);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ key: null, flights: null, meta: null, source: null, error: '' });

  const queryKey = [
    page,
    filters.origin,
    filters.destination,
    filters.departureDate,
    filters.cabin,
    filters.maxPrice,
  ].join('|');
  const loading = result.key !== queryKey;
  const flights = loading ? null : result.flights;
  const meta = loading ? null : result.meta;
  const source = loading ? null : result.source;
  const error = loading ? '' : result.error;

  useEffect(() => {
    let alive = true;
    const key = [
      page,
      filters.origin,
      filters.destination,
      filters.departureDate,
      filters.cabin,
      filters.maxPrice,
    ].join('|');
    const params = {
      page,
      limit: PAGE_SIZE,
      origin: filters.origin.trim() || undefined,
      destination: filters.destination.trim() || undefined,
      departureDate: filters.departureDate || undefined,
      cabin: filters.cabin || undefined,
      maxPrice: filters.maxPrice !== '' && Number(filters.maxPrice) >= 0 ? Number(filters.maxPrice) : undefined,
    };
    api.get('/flights', { params })
      .then((response) => {
        if (!alive) return;
        setResult({
          key,
          flights: response.data.data || [],
          meta: response.data.meta || null,
          source: response.data.source || 'catalog',
          error: '',
        });
      })
      .catch((requestError) => {
        if (!alive) return;
        const message = requestError.response
          ? apiErrorMessage(requestError, t('flights.load_error'))
          : t('flights.api_unavailable');
        setResult({
          key,
          flights: [],
          meta: null,
          source: null,
          error: message,
        });
      });
    return () => {
      alive = false;
    };
  }, [page, filters, t]);

  const submit = (event) => {
    event.preventDefault();
    setPage(1);
    setFilters({
      origin: form.origin.trim().toUpperCase().slice(0, 10),
      destination: form.destination.trim().toUpperCase().slice(0, 10),
      departureDate: form.departureDate,
      cabin: form.cabin,
      maxPrice: form.maxPrice === '' ? '' : String(form.maxPrice),
    });
  };

  const reset = () => {
    setForm(EMPTY_FORM);
    setFilters(EMPTY_FORM);
    setPage(1);
  };

  const swapRoute = () => {
    setForm((current) => ({ ...current, origin: current.destination, destination: current.origin }));
  };

  const chooseRoute = ({ origin, destination }) => {
    setForm((current) => ({ ...current, origin, destination }));
  };

  const goToPage = (next) => {
    setPage(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <main className="min-h-screen bg-ivory">
      <section className="relative left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] w-screen overflow-hidden bg-gradient-to-br from-navy-dark via-navy to-[#1b5b70]">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-32 h-96 w-96 rounded-full border border-white/10" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-16 h-64 w-64 rounded-full border border-white/10" />
        <div aria-hidden="true" className="pointer-events-none absolute bottom-0 left-1/3 h-40 w-40 rounded-full bg-teal/20 blur-3xl" />

        <div className="container-page relative pb-12 pt-8 sm:pb-16 sm:pt-10">
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-white/75 transition hover:text-white">
            {t('common.back_home')}
          </Link>

          <div className="mt-8 grid items-center gap-8 md:grid-cols-[1fr_auto] md:gap-12">
            <div className="max-w-2xl">
              <p className="mb-4 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-sand">
                <span className="h-px w-7 bg-sand" />
                {t('flights.hero_eyebrow')}
              </p>
              <h1 className="font-display text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl">
                {t('flights.title')}
                <span className="mt-2 block text-sand">{t('flights.hero_line')}</span>
              </h1>
              <p className="mt-5 max-w-xl text-sm leading-7 text-white/75 sm:text-base">
                {t('flights.subtitle')}
              </p>
            </div>

            <div className="hidden min-w-64 rounded-3xl border border-white/15 bg-white/[0.07] p-5 text-white shadow-2xl backdrop-blur-sm md:block">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/55">{t('flights.route_preview')}</p>
              <div className="mt-5 flex items-center justify-between">
                <div>
                  <p className="text-xs text-white/55">{t('flights.from')}</p>
                  <p className="mt-1 font-display text-2xl font-bold">DAR</p>
                </div>
                <div className="flex flex-1 items-center px-4 text-sand">
                  <span className="h-px flex-1 border-t border-dashed border-white/30" />
                  <PlaneIcon className="mx-2 h-5 w-5 rotate-90" />
                  <span className="h-px flex-1 border-t border-dashed border-white/30" />
                </div>
                <div className="text-right">
                  <p className="text-xs text-white/55">{t('flights.to')}</p>
                  <p className="mt-1 font-display text-2xl font-bold">ZNZ</p>
                </div>
              </div>
              <p className="mt-4 text-xs text-white/60">{t('flights.route_preview_hint')}</p>
            </div>
          </div>

          <form onSubmit={submit} className="mt-9 rounded-3xl border border-white/60 bg-white p-5 shadow-[0_24px_70px_rgba(4,23,42,0.24)] sm:p-7">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-heading">{t('flights.search_title')}</h2>
                <p className="mt-1 text-sm text-muted">{t('flights.search_hint')}</p>
              </div>
              <span className="inline-flex items-center gap-2 rounded-full bg-teal/10 px-3 py-1.5 text-xs font-semibold text-teal-dark">
                <span className="h-1.5 w-1.5 rounded-full bg-teal" />
                {t('flights.one_way')}
              </span>
            </div>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-end">
              <div className="grid grid-cols-[minmax(0,1fr)_40px_minmax(0,1fr)] items-end gap-2 sm:gap-3">
                <Input
                  label={t('flights.from')}
                  placeholder={t('flights.from_placeholder')}
                  maxLength={10}
                  autoComplete="off"
                  value={form.origin}
                  onChange={(event) => setForm({ ...form, origin: event.target.value })}
                />
                <button
                  type="button"
                  onClick={swapRoute}
                  aria-label={t('flights.swap')}
                  title={t('flights.swap')}
                  className="mb-1 flex h-10 w-10 items-center justify-center rounded-full border border-line bg-ivory text-teal transition hover:border-teal hover:bg-teal/10 focus-visible:outline-teal"
                >
                  <SwapIcon />
                </button>
                <Input
                  label={t('flights.to')}
                  placeholder={t('flights.to_placeholder')}
                  maxLength={10}
                  autoComplete="off"
                  value={form.destination}
                  onChange={(event) => setForm({ ...form, destination: event.target.value })}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label={t('flights.departure_date')}
                  type="date"
                  min={MIN_DEPARTURE_DATE}
                  value={form.departureDate}
                  onChange={(event) => setForm({ ...form, departureDate: event.target.value })}
                />
                <Select
                  label={t('flights.cabin')}
                  value={form.cabin}
                  onChange={(event) => setForm({ ...form, cabin: event.target.value })}
                >
                  {CABINS.map((cabin) => <option key={cabin.value} value={cabin.value}>{t(cabin.labelKey)}</option>)}
                </Select>
              </div>
            </div>

            <div className="mt-4 grid gap-4 border-t border-line/70 pt-4 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
              <div className="max-w-xs">
                <Input
                  label={t('flights.max_price')}
                  type="number"
                  min="0"
                  placeholder={t('flights.any')}
                  value={form.maxPrice}
                  onChange={(event) => setForm({ ...form, maxPrice: event.target.value })}
                />
                <p className="mt-1.5 text-[11px] text-muted">{t('flights.currency_hint')}</p>
              </div>
              <Button type="button" variant="ghost" onClick={reset} className="w-full sm:w-auto">
                {t('flights.clear')}
              </Button>
              <Button type="submit" size="lg" className="w-full sm:min-w-44">
                <PlaneIcon className="h-4 w-4" />
                {t('flights.search_btn')}
              </Button>
            </div>
          </form>
        </div>
      </section>

      <section className="py-10 sm:py-12">
        <div className="mb-9">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">{t('flights.route_eyebrow')}</p>
              <h2 className="mt-1 font-display text-xl font-bold text-heading">{t('flights.popular_routes')}</h2>
            </div>
            <p className="text-sm text-muted">{t('flights.routes_hint')}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {POPULAR_ROUTES.map((route) => (
              <button
                type="button"
                key={`${route.origin}-${route.destination}`}
                onClick={() => chooseRoute(route)}
                className="group flex items-center justify-between rounded-2xl border border-line bg-white px-4 py-3.5 text-left shadow-soft transition hover:-translate-y-0.5 hover:border-teal/40 hover:shadow-card"
              >
                <span>
                  <span className="block text-sm font-semibold text-heading">{t(route.labelKey)}</span>
                  <span className="mt-0.5 block text-xs text-muted">{route.origin} <span aria-hidden="true">→</span> {route.destination}</span>
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-teal/10 text-teal transition group-hover:bg-teal group-hover:text-white">
                  <PlaneIcon className="h-4 w-4 rotate-90" />
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">{t('flights.results_eyebrow')}</p>
            <h2 className="mt-1 font-display text-2xl font-bold text-heading">{t('flights.results_title')}</h2>
            {!loading && meta && (
              <p className="mt-1 text-sm text-muted">{meta.total} {t('flights.results_count')}</p>
            )}
          </div>
          {!loading && source && (
            <Badge tone={source === 'amadeus' ? 'teal' : 'neutral'}>
              {t(source === 'amadeus' ? 'flights.live_source' : 'flights.catalog_source')}
            </Badge>
          )}
        </div>

        {loading ? (
          <div className="rounded-3xl border border-line bg-white">
            <PageLoader />
          </div>
        ) : error ? (
          <Alert>{error}</Alert>
        ) : !flights || flights.length === 0 ? (
          <div className="rounded-3xl border border-line bg-white">
            <EmptyState title={t('flights.empty_title')} hint={t('flights.empty_hint')} />
          </div>
        ) : (
          <>
            <div className="space-y-4">
              {flights.map((flight) => <FlightCard key={flight.id} flight={flight} t={t} />)}
            </div>

            {meta && meta.totalPages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-4">
                <button
                  disabled={meta.page <= 1}
                  onClick={() => goToPage(meta.page - 1)}
                  className="cursor-pointer text-sm font-semibold text-navy transition hover:text-teal disabled:cursor-not-allowed disabled:opacity-30"
                >
                  {t('tours.prev')}
                </button>
                <span className="rounded-full bg-white px-4 py-2 text-sm text-muted shadow-soft">
                  {t('common.page')} {meta.page} {t('common.of')} {meta.totalPages}
                </span>
                <button
                  disabled={meta.page >= meta.totalPages}
                  onClick={() => goToPage(meta.page + 1)}
                  className="cursor-pointer text-sm font-semibold text-navy transition hover:text-teal disabled:cursor-not-allowed disabled:opacity-30"
                >
                  {t('tours.next')}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
