import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import api from '../api/client';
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
  { value: '', label: 'All places' },
  { value: 'national_park', label: 'National parks' },
  { value: 'historic_site', label: 'Historic sites' },
  { value: 'beach', label: 'Beaches' },
  { value: 'attraction', label: 'Attractions' },
  { value: 'museum', label: 'Museums' },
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
          <h1 className="font-display text-3xl font-bold md:text-4xl">Map of Tanzania</h1>
          <p className="mt-1 text-sm text-muted">
            National parks, beaches, historic sites and attractions on one map.
          </p>
        </div>
        <Link to="/" className="text-sm font-semibold text-brand hover:underline">← Home</Link>
      </div>

      <div className="mt-6 w-64">
        <Select label="Filter" value={type} onChange={(e) => setType(e.target.value)}>
          {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </Select>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-line shadow-sm" style={{ height: 520 }}>
        {places === null ? (
          <PageLoader />
        ) : points.length === 0 ? (
          <EmptyState title="No mapped places" hint="Add coordinates to places to see them here." />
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
                      {cap(p.placeType?.replace(/_/g, ' '))}
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-ink">{p.name}</p>
                    <p className="mt-0.5 text-xs text-muted">{p.region}</p>
                    <Link
                      to={`/places/${p.slug}`}
                      className="mt-2 inline-block text-xs font-bold text-[#1A5C38] hover:underline"
                    >
                      View place →
                    </Link>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        )}
      </div>

      <p className="mt-4 text-center text-xs text-muted">
        {places === null ? 'Loading…' : `${points.length} places shown · Maps © OpenStreetMap contributors`}
      </p>
    </div>
  );
}
