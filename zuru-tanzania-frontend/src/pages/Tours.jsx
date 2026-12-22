import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../api/client';
import { TourCard } from './Home.jsx';
import { PageLoader, EmptyState, Select, Input } from '../components/ui.jsx';
import { useLanguage } from '../lib/i18n.jsx';

const CATEGORIES = ['safari', 'beach', 'culture', 'hiking', 'diving', 'wildlife', 'city'];
const SORTS = [
  ['newest', 'tours.sort_newest'],
  ['price_asc', 'tours.sort_price_asc'],
  ['price_desc', 'tours.sort_price_desc'],
  ['rating', 'tours.sort_rating'],
  ['duration', 'tours.sort_duration'],
];

export default function Tours() {
  const { t } = useLanguage();
  const [params, setParams] = useSearchParams();
  const [tours, setTours] = useState(null);
  const [meta, setMeta] = useState(null);

  const q = params.get('q') || '';
  const category = params.get('category') || '';
  const sort = params.get('sort') || 'newest';
  const page = Number(params.get('page') || 1);

  const update = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    // Changing filters resets to page 1; changing the page must keep it.
    if (key !== 'page') next.delete('page');
    setTours(null);
    setMeta(null);
    setParams(next);
  };

  useEffect(() => {
    let alive = true;
    api.get('/tours', { params: { q: q || undefined, category: category || undefined, sort, page, limit: 12 } })
      .then((r) => {
        if (!alive) return;
        setTours(r.data.data || []);
        setMeta(r.data.meta || null);
      })
      .catch(() => {
        if (!alive) return;
        setTours([]);
        setMeta(null);
      });
    return () => { alive = false; };
  }, [q, category, sort, page]);

  return (
    <div className="px-6 md:px-14 py-12">
      <h1 className="font-display font-bold text-3xl mb-2">{t('tours.title')}</h1>
      <p className="text-sm text-muted mb-6">{t('tours.subtitle')}</p>

      <div className="flex flex-wrap gap-3 mb-8 items-end">
        <div className="w-56">
          <Input label={t('tours.search')} placeholder={t('tours.search_placeholder')} value={q} onChange={(e) => update('q', e.target.value)} />
        </div>
        <div className="w-44">
          <Select label={t('tours.category')} value={category} onChange={(e) => update('category', e.target.value)}>
            <option value="">{t('tours.all_categories')}</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}
          </Select>
        </div>
        <div className="w-52">
          <Select label={t('tours.sort')} value={sort} onChange={(e) => update('sort', e.target.value)}>
            {SORTS.map(([v, k]) => <option key={v} value={v}>{t(k)}</option>)}
          </Select>
        </div>
      </div>

      {tours === null ? <PageLoader /> : tours.length === 0 ? (
        <EmptyState title={t('tours.empty_title')} hint={t('tours.empty_hint')} />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {tours.map((tour) => <TourCard key={tour.id} tour={tour} />)}
          </div>
          {meta && meta.totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 mt-10">
              <button disabled={page <= 1} onClick={() => update('page', String(page - 1))} className="text-sm font-semibold text-gp disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed">{t('tours.prev')}</button>
              <span className="text-sm text-muted">{t('common.page')} {meta.page} {t('common.of')} {meta.totalPages}</span>
              <button disabled={page >= meta.totalPages} onClick={() => update('page', String(page + 1))} className="text-sm font-semibold text-gp disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed">{t('tours.next')}</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
