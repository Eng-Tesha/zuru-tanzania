import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  apiErrorMessage,
  destinations as destinationsApi,
  flights as flightsApi,
  hotels as hotelsApi,
  places as placesApi,
  restaurants as restaurantsApi,
  tours as toursApi,
} from '../api/client.js';
import { useWishlist } from '../context/WishlistContext.jsx';
import { useLanguage } from '../lib/i18n.jsx';
import { tzs } from '../lib/format.js';
import { Alert, Badge, Button, Card, EmptyState, PageLoader } from '../components/ui.jsx';

const TYPE_META = {
  stay: { labelKey: 'wishlist.type_stay', fallback: 'Stays', browseTo: '/stays' },
  tour: { labelKey: 'wishlist.type_tour', fallback: 'Tours', browseTo: '/tours' },
  destination: { labelKey: 'wishlist.type_destination', fallback: 'Destinations', browseTo: '/destinations' },
  place: { labelKey: 'wishlist.type_place', fallback: 'Places', browseTo: '/places' },
  restaurant: { labelKey: 'wishlist.type_restaurant', fallback: 'Restaurants', browseTo: '/restaurants' },
  flight: { labelKey: 'wishlist.type_flight', fallback: 'Flights', browseTo: '/flights' },
};

const TYPE_ORDER = ['stay', 'tour', 'destination', 'place', 'restaurant', 'flight'];

function mapDetailsByType(results) {
  const [staysRes, toursRes, destRes, placesRes, restRes, flightsRes] = results;
  const map = {
    stay: new Map(),
    tour: new Map(),
    destination: new Map(),
    place: new Map(),
    restaurant: new Map(),
    flight: new Map(),
  };

  if (staysRes.status === 'fulfilled') {
    for (const h of staysRes.value.data?.data || []) {
      map.stay.set(h.id, {
        title: h.name,
        subtitle: [h.city, h.region].filter(Boolean).join(', '),
        price: h.pricePerNightTzs > 0 ? `${tzs(h.pricePerNightTzs)} / night` : null,
        image: h.image || null,
        to: `/stays/${h.slug}`,
      });
    }
  }
  if (toursRes.status === 'fulfilled') {
    for (const item of toursRes.value.data?.data || []) {
      map.tour.set(item.id, {
        title: item.title,
        subtitle: item.destination?.name || '',
        price: item.priceTzs > 0 ? tzs(item.priceTzs) : null,
        image: item.coverImage || null,
        to: `/tours/${item.slug}`,
      });
    }
  }
  if (destRes.status === 'fulfilled') {
    for (const d of destRes.value.data?.data || []) {
      map.destination.set(d.id, {
        title: d.name,
        subtitle: d.region || '',
        price: null,
        image: d.coverImage || null,
        to: `/destinations/${d.slug}`,
      });
    }
  }
  if (placesRes.status === 'fulfilled') {
    for (const p of placesRes.value.data?.data || []) {
      map.place.set(p.id, {
        title: p.name,
        subtitle: p.region || '',
        price: null,
        image: p.coverImage || null,
        to: `/places/${p.slug}`,
      });
    }
  }
  if (restRes.status === 'fulfilled') {
    for (const r of restRes.value.data?.data || []) {
      map.restaurant.set(r.id, {
        title: r.name,
        subtitle: [r.cuisine, r.city].filter(Boolean).join(' · '),
        price: r.minPriceTzs > 0 ? `${tzs(r.minPriceTzs)}+` : null,
        image: r.image || null,
        to: `/restaurants`,
      });
    }
  }
  if (flightsRes.status === 'fulfilled') {
    for (const f of flightsRes.value.data?.data || []) {
      map.flight.set(f.id, {
        title: `${f.airline} ${f.flightNumber}`,
        subtitle: `${f.departure?.airport || ''} → ${f.arrival?.airport || ''}`,
        price: f.price > 0 ? tzs(f.price) : null,
        image: null,
        to: '/flights',
      });
    }
  }

  return map;
}

export default function SavedItems() {
  const { t } = useLanguage();
  const { items, loading, remove } = useWishlist();
  const [catalogMap, setCatalogMap] = useState(null);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    Promise.allSettled([
      hotelsApi.list({ limit: 100 }),
      toursApi.list({ limit: 100 }),
      destinationsApi.list({ limit: 100 }),
      placesApi.list({ limit: 100 }),
      restaurantsApi.list({ limit: 100 }),
      flightsApi.list({ limit: 100 }),
    ]).then((results) => {
      if (alive) setCatalogMap(mapDetailsByType(results));
    });
    return () => { alive = false; };
  }, []);

  const grouped = useMemo(() => {
    const groups = new Map();
    for (const item of items) {
      if (!groups.has(item.itemType)) groups.set(item.itemType, []);
      groups.get(item.itemType).push(item);
    }
    return TYPE_ORDER.filter((type) => groups.has(type)).map((type) => ({
      type,
      entries: groups.get(type),
    }));
  }, [items]);

  const handleRemove = async (id) => {
    setBusyId(id);
    setError('');
    try {
      await remove(id);
    } catch (err) {
      setError(apiErrorMessage(err, t('wishlist.error', 'Could not update saved items')));
    } finally {
      setBusyId('');
    }
  };

  if (loading || catalogMap === null) return <PageLoader />;

  return (
    <div className="mx-auto max-w-5xl px-5 py-10 md:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-heading">{t('wishlist.title', 'Saved items')}</h1>
          <p className="mt-1 text-sm text-muted">{t('wishlist.subtitle', 'Keep track of stays, tours, places, and dining you want to revisit.')}</p>
        </div>
        <Button as={Link} to="/tours" variant="outline" size="sm">
          {t('wishlist.explore', 'Explore more')}
        </Button>
      </div>

      {error && <div className="mb-6"><Alert>{error}</Alert></div>}

      {grouped.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            title={t('wishlist.empty_title', 'Nothing saved yet')}
            hint={t('wishlist.empty_hint', 'Tap Save on any stay, tour, destination, place, or restaurant to keep it here.')}
          />
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button as={Link} to="/stays" size="sm">{t('nav.stays', 'Stays')}</Button>
            <Button as={Link} to="/tours" variant="outline" size="sm">{t('nav.things_to_do', 'Things to Do')}</Button>
            <Button as={Link} to="/places" variant="outline" size="sm">{t('nav.places', 'Places')}</Button>
          </div>
        </Card>
      ) : (
        <div className="space-y-8">
          {grouped.map(({ type, entries }) => {
            const meta = TYPE_META[type] || { fallback: type, browseTo: '/' };
            return (
              <section key={type}>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-display text-xl font-bold text-heading">
                    {t(meta.labelKey, meta.fallback)} ({entries.length})
                  </h2>
                  <Link to={meta.browseTo} className="text-xs font-semibold text-teal hover:underline">
                    {t('wishlist.browse_all', 'Browse all')} →
                  </Link>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {entries.map((entry) => {
                    const detail = catalogMap[type]?.get(entry.itemId);
                    return (
                      <Card key={entry.id} className="flex flex-col overflow-hidden">
                        {detail?.image ? (
                          <img src={detail.image} alt={detail.title} className="h-36 w-full object-cover" loading="lazy" />
                        ) : (
                          <div className="flex h-24 items-center justify-center bg-gradient-to-br from-navy via-teal-dark to-navy px-4 text-center">
                            <span className="font-display text-sm font-semibold text-sand">
                              {t(meta.labelKey, meta.fallback)}
                            </span>
                          </div>
                        )}
                        <div className="flex flex-1 flex-col p-4">
                          <div className="mb-2 flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              {detail ? (
                                <Link to={detail.to} className="line-clamp-1 font-semibold text-heading hover:text-teal">
                                  {detail.title}
                                </Link>
                              ) : (
                                <p className="font-semibold text-muted">{t('wishlist.unavailable', 'Listing unavailable')}</p>
                              )}
                              <p className="mt-0.5 truncate text-xs text-muted">
                                {detail?.subtitle || entry.itemId.slice(0, 8)}
                              </p>
                            </div>
                            <Badge tone="neutral">{type}</Badge>
                          </div>
                          {detail?.price && (
                            <p className="mb-3 text-sm font-bold text-teal-dark">{detail.price}</p>
                          )}
                          <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3">
                            {detail ? (
                              <Link to={detail.to} className="text-xs font-semibold text-navy hover:text-teal hover:underline">
                                {t('wishlist.view', 'View details')}
                              </Link>
                            ) : (
                              <span className="text-xs text-muted">{t('wishlist.removed_hint', 'May have been removed')}</span>
                            )}
                            <button
                              type="button"
                              disabled={busyId === entry.id}
                              onClick={() => handleRemove(entry.id)}
                              className="cursor-pointer text-xs font-semibold text-red-600 hover:underline disabled:opacity-50"
                            >
                              {busyId === entry.id ? '…' : t('wishlist.remove', 'Remove')}
                            </button>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
