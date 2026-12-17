import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { apiErrorMessage } from '../api/client';
import { Button, Input, Select, Alert, PageLoader, EmptyState } from '../components/ui.jsx';

const CABINS = [
  { value: '', label: 'Any cabin' },
  { value: 'economy', label: 'Economy' },
  { value: 'business', label: 'Business' },
  { value: 'first', label: 'First' },
];

const EMPTY_FORM = { origin: '', destination: '', departureDate: '', cabin: '', maxPrice: '' };
const PAGE_SIZE = 10;

const formatDate = (d) => (d ? String(d).slice(0, 10) : '');

export default function Flights() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [filters, setFilters] = useState(EMPTY_FORM);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ key: null, flights: null, meta: null, error: '' });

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
      .then((r) => {
        if (!alive) return;
        setResult({ key, flights: r.data.data || [], meta: r.data.meta || null, error: '' });
      })
      .catch((err) => {
        if (!alive) return;
        setResult({
          key,
          flights: [],
          meta: null,
          error: apiErrorMessage(err, 'Could not search flights'),
        });
      });
    return () => {
      alive = false;
    };
  }, [page, filters]);

  const submit = (e) => {
    e.preventDefault();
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

  const goToPage = (next) => {
    setPage(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <main className="mx-auto min-h-screen max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <Link to="/" className="text-sm font-medium text-green-700 hover:underline">
          ← Back to Home
        </Link>
        <h1 className="mt-5 text-3xl font-bold tracking-tight text-gray-900">Find Flights</h1>
        <p className="mt-3 max-w-2xl text-gray-600">
          Search flight offers into, out of and across Tanzania.
        </p>
      </div>

      <form onSubmit={submit} className="mb-8 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
          <Input
            label="From"
            placeholder="e.g. DAR"
            maxLength={10}
            value={form.origin}
            onChange={(e) => setForm({ ...form, origin: e.target.value })}
          />
          <Input
            label="To"
            placeholder="e.g. ZNZ"
            maxLength={10}
            value={form.destination}
            onChange={(e) => setForm({ ...form, destination: e.target.value })}
          />
          <Input
            label="Departure date"
            type="date"
            value={form.departureDate}
            onChange={(e) => setForm({ ...form, departureDate: e.target.value })}
          />
          <Select
            label="Cabin"
            value={form.cabin}
            onChange={(e) => setForm({ ...form, cabin: e.target.value })}
          >
            {CABINS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </Select>
          <Input
            label="Max price"
            type="number"
            min="0"
            placeholder="Any"
            value={form.maxPrice}
            onChange={(e) => setForm({ ...form, maxPrice: e.target.value })}
          />
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button type="submit">Search flights</Button>
          <Button type="button" variant="outline" onClick={reset}>Clear</Button>
        </div>
      </form>

      {loading ? (
        <PageLoader />
      ) : error ? (
        <Alert>{error}</Alert>
      ) : !flights || flights.length === 0 ? (
        <EmptyState title="No flights found" hint="Try a different route, date or cabin." />
      ) : (
        <>
          <div className="space-y-3">
            {flights.map((f) => (
              <article key={f.id} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-gray-900">{f.airline}</span>
                      <span className="text-sm text-gray-500">{f.flightNumber}</span>
                      <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium capitalize text-gray-600">
                        {f.cabin}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-gray-800">
                      <div>
                        <div className="font-semibold">{f.departure.time} · {f.departure.airport}</div>
                        <div className="text-xs text-gray-500">{f.departure.city}</div>
                      </div>
                      <div className="text-center text-xs text-gray-500">
                        <div className="whitespace-nowrap">→ {f.duration}</div>
                        <div>{f.stopsText}</div>
                      </div>
                      <div>
                        <div className="font-semibold">{f.arrival.time} · {f.arrival.airport}</div>
                        <div className="text-xs text-gray-500">{f.arrival.city}</div>
                      </div>
                    </div>
                    <p className="mt-2 text-xs text-gray-500">
                      Departs {formatDate(f.departure.date)} · Baggage: {f.baggage || '—'}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-green-700">
                      {f.currency} {Number(f.price).toLocaleString()}
                    </div>
                    {f.available === false && (
                      <div className="text-xs font-medium text-red-600">Unavailable</div>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>

          {meta && meta.totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-3">
              <button
                disabled={meta.page <= 1}
                onClick={() => goToPage(meta.page - 1)}
                className="cursor-pointer text-sm font-semibold text-green-700 disabled:cursor-not-allowed disabled:opacity-30"
              >
                ← Prev
              </button>
              <span className="text-sm text-gray-500">Page {meta.page} of {meta.totalPages}</span>
              <button
                disabled={meta.page >= meta.totalPages}
                onClick={() => goToPage(meta.page + 1)}
                className="cursor-pointer text-sm font-semibold text-green-700 disabled:cursor-not-allowed disabled:opacity-30"
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}
    </main>
  );
}
