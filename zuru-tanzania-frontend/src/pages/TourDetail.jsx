import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api, { apiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext.jsx';
import { tzs, dateShort, cap } from '../lib/format';
import { Button, Select, Badge, PageLoader, EmptyState, Alert } from '../components/ui.jsx';
import WishlistButton from '../components/WishlistButton.jsx';
import { useLanguage } from '../lib/i18n.jsx';

function ReviewForm({ tourId, onPosted }) {
  const { t } = useLanguage();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await api.put(`/tours/${tourId}/reviews`, { rating, comment });
      setComment('');
      onPosted();
    } catch (err) {
      setError(apiErrorMessage(err, t('tour.review_error')));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="border border-line rounded-xl p-4 mt-4">
      <p className="text-sm font-semibold mb-2">{t('tour.review_title')}</p>
      {error && <div className="mb-2"><Alert>{error}</Alert></div>}
      <div className="flex gap-1 mb-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <button type="button" key={n} onClick={() => setRating(n)} className={`text-xl cursor-pointer ${n <= rating ? 'text-gl' : 'text-line'}`}>★</button>
        ))}
      </div>
      <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} placeholder={t('tour.review_placeholder')} className="w-full border border-line rounded-xl px-3 py-2 text-sm outline-none focus:border-gp mb-3" />
      <Button type="submit" disabled={busy}>{busy ? t('tour.review_posting') : t('tour.review_submit')}</Button>
      <p className="text-xs text-muted mt-2">{t('tour.review_note')}</p>
    </form>
  );
}

export default function TourDetail() {
  const { t } = useLanguage();
  const { slug } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [tour, setTour] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [departureId, setDepartureId] = useState('');
  const [seats, setSeats] = useState(1);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const load = () => {
    api.get(`/tours/${slug}`)
      .then((r) => {
        setTour(r.data.data);
        if (r.data.data.departures[0]) setDepartureId(r.data.data.departures[0].id);
      })
      .catch(() => setNotFound(true));
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [slug]);

  useEffect(() => {
    if (!tour) return;
    api.get(`/tours/${tour.id}/reviews`).then((r) => setReviews(r.data.data)).catch(() => {});
  }, [tour]);

  const selectedDep = tour?.departures.find((d) => d.id === departureId);

  const book = async () => {
    setError('');
    if (!user) return navigate('/login', { state: { from: { pathname: `/tours/${slug}` } } });
    if (!departureId) return setError(t('tour.pick_departure'));
    setBusy(true);
    try {
      const { data } = await api.post('/bookings', { departureId, seats: Number(seats) });
      navigate(`/bookings/${data.data.id}`);
    } catch (err) {
      setError(apiErrorMessage(err, t('tour.book_error')));
    } finally {
      setBusy(false);
    }
  };

  if (notFound) return <EmptyState title={t('common.tour_not_found')} hint={t('common.not_found_hint')} />;
  if (!tour) return <PageLoader />;

  return (
    <div>
      <div className="relative h-72 md:h-96">
        {tour.coverImage ? (
          <img src={tour.coverImage} alt={tour.title} className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-gm to-gd" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
        <div className="absolute inset-0 flex flex-col justify-end p-6 md:p-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="flex gap-2 mb-2">
                <Badge tone="gold">{cap(tour.category)}</Badge>
                <Badge>{cap(tour.difficulty)}</Badge>
              </div>
              <h1 className="font-display text-white font-bold text-3xl md:text-5xl mb-1">{tour.title}</h1>
              <Link to={`/destinations/${tour.destination.slug}`} className="text-white/70 text-sm hover:text-white">📍 {tour.destination.name}</Link>
            </div>
            <WishlistButton itemType="tour" itemId={tour.id} />
          </div>
        </div>
      </div>

      <div className="px-6 md:px-14 py-10 grid md:grid-cols-[1fr_340px] gap-10">
        <div>
          <p className="text-ink leading-relaxed mb-6">{tour.description}</p>

          {tour.inclusions?.length > 0 && (
            <div className="mb-8">
              <h3 className="font-display font-semibold text-lg mb-2">{t('tour.included')}</h3>
              <ul className="grid grid-cols-2 gap-2 text-sm text-muted">
                {tour.inclusions.map((i) => <li key={i}>✓ {i}</li>)}
              </ul>
            </div>
          )}

          <div className="flex items-center gap-2 mb-8">
            <span className="font-bold text-lg">⭐ {tour.rating}</span>
            <span className="text-sm text-muted">({tour.reviewCount} {tour.reviewCount === 1 ? t('tour.review_one') : t('tour.review_many')})</span>
          </div>

          <h3 className="font-display font-semibold text-lg mb-3">{t('tour.reviews')}</h3>
          {reviews.length === 0 ? (
            <p className="text-sm text-muted">{t('tour.no_reviews')}</p>
          ) : (
            <div className="space-y-4 mb-2">
              {reviews.map((r) => (
                <div key={r.id} className="border-b border-line pb-4">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold text-sm">{r.author.name}</span>
                    <span className="text-gl text-xs">{'★'.repeat(r.rating)}</span>
                  </div>
                  <p className="text-sm text-muted">{r.comment}</p>
                </div>
              ))}
            </div>
          )}
          {user && <ReviewForm tourId={tour.id} onPosted={() => api.get(`/tours/${tour.id}/reviews`).then((r) => setReviews(r.data.data))} />}
        </div>

        <aside className="border border-line rounded-2xl p-5 h-fit sticky top-20">
          <div className="font-bold text-2xl mb-1">{tzs(tour.priceTzs)}</div>
          <p className="text-xs text-muted mb-4">{t('tour.per_person')} · {tour.durationDays} {tour.durationDays > 1 ? t('tour.days') : t('tour.day')}</p>

          {tour.departures.length === 0 ? (
            <Alert tone="info">{t('tour.no_departures')}</Alert>
          ) : (
            <>
              <Select label={t('tour.departure')} value={departureId} onChange={(e) => setDepartureId(e.target.value)} className="mb-3">
                {tour.departures.map((d) => (
                  <option key={d.id} value={d.id} disabled={d.seatsLeft === 0}>
                    {dateShort(d.startDate)} — {d.seatsLeft} {d.seatsLeft === 1 ? t('tour.seat') : t('tour.seats')} {t('tour.left')}
                  </option>
                ))}
              </Select>
              <Select label={t('tour.travellers')} value={seats} onChange={(e) => setSeats(e.target.value)} className="mb-4">
                {Array.from({ length: Math.min(selectedDep?.seatsLeft || 1, 10) }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>{n} {n > 1 ? t('tour.travellers') : t('tour.traveller')}</option>
                ))}
              </Select>
              {selectedDep && (
                <div className="flex justify-between text-sm font-semibold mb-4 pt-3 border-t border-line">
                  <span>{t('tour.total')}</span>
                  <span>{tzs(selectedDep.priceTzs * seats)}</span>
                </div>
              )}
              {error && <div className="mb-3"><Alert>{error}</Alert></div>}
              <Button onClick={book} disabled={busy || !selectedDep || selectedDep.seatsLeft === 0} className="w-full justify-center">
                {busy ? t('tour.booking') : selectedDep?.seatsLeft === 0 ? t('tour.sold_out') : t('btn.book')}
              </Button>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
