import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import api from '../api/client';
import { useLanguage } from '../lib/i18n.jsx';
import { PageLoader, Select, EmptyState } from '../components/ui.jsx';
import { cap } from '../lib/format';

// Fix Leaflet's default marker icons under bundlers (their URLs break).
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const TYPES = [
  { value: '', labelKey: 'places.all_places' },
  { value: 'national_park', labelKey: 'places.type_national_park' },
  { value: 'historic_site', labelKey: 'places.type_historic_site' },
  { value: 'beach', labelKey: 'places.type_beach' },
  { value: 'attraction', labelKey: 'places.type_attraction' },
  { value: 'museum', labelKey: 'places.type_museum' },
];

// Tanzania is roughly 1.1–11.7°S, 29.3–40.4°E.
const TZ_CENTER = [-6.37, 34.9];
const TZ_ZOOM = 5.4;

function FitAll({ points }) {
  const map = useMap();
  useEffect(() => {
    if (!points.length) return;
    const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng]));
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 8 });
  }, [points, map]);
  return null;
}

export default function AttractionsMap() {
  const { t } = useLanguage();
  const [places, setPlaces] = useState(null);
  const [type, setType] = useState('');

  useEffect(() => {
    api.get('/places', { params: { limit: 100 } })
      .then((r) => setPlaces(r.data.data))
      .catch(() => setPlaces([]));
  }, []);

  const points = useMemo(
    () => (places || [])
      .filter((p) => p.latitude != null && p.longitude != null)
      .filter((p) => !type || p.placeType === type)
      .map((p) => ({ ...p, lat: Number(p.latitude), lng: Number(p.longitude) })),
    [places, type]
  );

  return (
    <div className="mx-auto max-w-6xl px-6 py-12 md:px-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold md:text-4xl">{t('map.title')}</h1>
          <p className="mt-1 text-sm text-muted">
            {t('map.subtitle')}
          </p>
        </div>
        <Link to="/" className="text-sm font-semibold text-brand hover:underline">{t('destinations.home')}</Link>
      </div>

      <div className="mt-6 w-64">
        <Select label={t('map.filter')} value={type} onChange={(e) => setType(e.target.value)}>
          {TYPES.map((item) => <option key={item.value} value={item.value}>{t(item.labelKey)}</option>)}
        </Select>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-line shadow-sm" style={{ height: 520 }}>
        {places === null ? (
          <PageLoader />
        ) : points.length === 0 ? (
          <EmptyState title={t('map.empty_title')} hint={t('map.empty_hint')} />
        ) : (
          <MapContainer
            center={TZ_CENTER}
            zoom={TZ_ZOOM}
            scrollWheelZoom
            className="h-full w-full"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <FitAll points={points} />
            {points.map((p) => (
              <Marker key={p.id} position={[p.lat, p.lng]}>
                <Popup>
                  <div className="min-w-[180px]">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-muted">
                      {t(`places.type_${p.placeType}`, cap(p.placeType?.replace(/_/g, ' ')))}
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-ink">{p.name}</p>
                    <p className="mt-0.5 text-xs text-muted">{p.region}</p>
                    <Link
                      to={`/places/${p.slug}`}
                      className="mt-2 inline-block text-xs font-bold text-[#1A5C38] hover:underline"
                    >
                      {t('map.view_place')}
                    </Link>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        )}
      </div>

      <p className="mt-4 text-center text-xs text-muted">
        {places === null ? t('map.loading') : `${points.length} ${t('map.shown')}`}
      </p>
    </div>
  );
}
