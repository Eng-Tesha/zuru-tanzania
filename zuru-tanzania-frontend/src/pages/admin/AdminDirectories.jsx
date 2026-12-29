import {
  flights as flightsApi,
  hospitals as hospitalsApi,
  hotels as hotelsApi,
  places as placesApi,
  restaurants as restaurantsApi,
  transport as transportApi,
} from '../../api/client.js';
import { tzs } from '../../lib/format.js';
import AdminDirectoryManager from '../../components/admin/AdminDirectoryManager.jsx';
import ImageUploader from '../../components/ImageUploader.jsx';

const PLACE_TYPES = [
  { value: 'national_park', label: 'National park' },
  { value: 'historic_site', label: 'Historic site' },
  { value: 'beach', label: 'Beach' },
  { value: 'attraction', label: 'Attraction' },
  { value: 'museum', label: 'Museum' },
];

const STAY_CATEGORIES = [
  'hotel', 'lodge', 'resort', 'apartment', 'villa', 'guesthouse', 'bnb', 'hostel', 'campsite', 'homestay',
].map((value) => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) }));

const HOSPITAL_TYPES = [
  'hospital', 'clinic', 'emergency', 'pharmacy', 'lab', 'specialist',
].map((value) => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) }));

const TRANSIT_TYPES = [
  'bus', 'daladala', 'bodaboda', 'ferry', 'train', 'minibus', 'shuttle',
].map((value) => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) }));

const CABIN_TYPES = [
  { value: 'economy', label: 'Economy' },
  { value: 'business', label: 'Business' },
  { value: 'first', label: 'First' },
];

const PLACE_FIELDS = [
  { name: 'name', label: 'Name', required: true },
  { name: 'place_type', label: 'Type', type: 'select', required: true, defaultValue: 'attraction', options: PLACE_TYPES },
  { name: 'region', label: 'Region', required: true },
  { name: 'description', label: 'Description', type: 'textarea', rows: 4 },
];

export function AdminPlaces() {
  return (
    <AdminDirectoryManager
      apiClient={placesApi}
      singularLabel="place"
      pluralLabel="places"
      fields={PLACE_FIELDS}
      getTitle={(p) => p.name}
      getSubtitle={(p) => `${p.region} · ${String(p.placeType || '').replace(/_/g, ' ')}`}
      getBadge={(p) => ({
        tone: p.isPublished === false ? 'neutral' : 'success',
        label: p.isPublished === false ? 'draft' : 'published',
      })}
      toForm={(p) => ({
        name: p.name || '',
        place_type: p.placeType || 'attraction',
        region: p.region || '',
        description: p.description || '',
      })}
      renderExtraForm={(item, { reload }) => (
        <ImageUploader
          kind="place"
          ownerId={item.id}
          title="Place gallery images"
          buttonLabel="Upload place photos"
          onUploaded={() => reload()}
        />
      )}
    />
  );
}

const HOTEL_FIELDS = [
  { name: 'name', label: 'Name', required: true },
  { name: 'category', label: 'Category', type: 'select', required: true, defaultValue: 'hotel', options: STAY_CATEGORIES },
  { name: 'placeSlug', label: 'Place slug (optional)', placeholder: 'e.g. nungwi-beach' },
  { name: 'city', label: 'City', required: true },
  { name: 'region', label: 'Region' },
  { name: 'address', label: 'Address' },
  { name: 'description', label: 'Description', type: 'textarea', rows: 3 },
  { name: 'stars', label: 'Stars (1–5)', type: 'number', required: true, min: 1, max: 5, defaultValue: 3 },
  { name: 'pricePerNightTzs', label: 'Price per night (TZS)', type: 'number', required: true, min: 0 },
  { name: 'maxGuests', label: 'Max guests', type: 'number', min: 1 },
  { name: 'checkIn', label: 'Check-in time', placeholder: '15:00' },
  { name: 'checkOut', label: 'Check-out time', placeholder: '11:00' },
  { name: 'available', label: 'Available for booking', type: 'checkbox', defaultValue: true },
];

export function AdminHotels() {
  return (
    <AdminDirectoryManager
      apiClient={hotelsApi}
      singularLabel="stay"
      pluralLabel="stays"
      fields={HOTEL_FIELDS}
      getTitle={(h) => h.name}
      getSubtitle={(h) => `${h.city}${h.region ? `, ${h.region}` : ''} · ${h.category} · ${tzs(h.pricePerNightTzs)}`}
      getBadge={(h) => ({
        tone: h.available === false ? 'warn' : 'success',
        label: h.available === false ? 'unavailable' : `${h.stars}★`,
      })}
    />
  );
}

const RESTAURANT_FIELDS = [
  { name: 'name', label: 'Name', required: true },
  { name: 'city', label: 'City', required: true },
  { name: 'region', label: 'Region' },
  { name: 'address', label: 'Address' },
  { name: 'cuisine', label: 'Cuisine', placeholder: 'Swahili, Seafood, Grill' },
  { name: 'dietary', label: 'Dietary tags (comma-separated)', type: 'tags', sendEmptyArray: true, placeholder: 'vegetarian, halal, vegan' },
  { name: 'features', label: 'Features (comma-separated)', type: 'tags', sendEmptyArray: true, placeholder: 'outdoor seating, wifi' },
  { name: 'phone', label: 'Phone' },
  { name: 'priceLevel', label: 'Price level (1–5)', type: 'number', required: true, min: 1, max: 5, defaultValue: 2 },
  { name: 'minPriceTzs', label: 'Min price (TZS)', type: 'number', min: 0 },
  { name: 'maxPriceTzs', label: 'Max price (TZS)', type: 'number', min: 0 },
  { name: 'rating', label: 'Rating (0–5)', type: 'number', min: 0, max: 5, step: '0.1' },
  { name: 'hours', label: 'Hours', placeholder: '08:00–22:00' },
  { name: 'description', label: 'Description', type: 'textarea', rows: 3 },
  { name: 'isOpenNow', label: 'Open now', type: 'checkbox', defaultValue: true },
];

export function AdminRestaurants() {
  return (
    <AdminDirectoryManager
      apiClient={restaurantsApi}
      singularLabel="restaurant"
      pluralLabel="restaurants"
      fields={RESTAURANT_FIELDS}
      getTitle={(r) => r.name}
      getSubtitle={(r) => `${r.city} · ${r.cuisine || 'Mixed'} · ${'$'.repeat(Math.max(1, Math.min(5, r.priceLevel || 1)))}`}
      getBadge={(r) => ({
        tone: r.isOpenNow ? 'success' : 'neutral',
        label: r.isOpenNow ? 'open' : 'closed',
      })}
    />
  );
}

const HOSPITAL_FIELDS = [
  { name: 'name', label: 'Name', required: true },
  { name: 'type', label: 'Type', type: 'select', required: true, defaultValue: 'hospital', options: HOSPITAL_TYPES },
  { name: 'city', label: 'City', required: true },
  { name: 'region', label: 'Region' },
  { name: 'address', label: 'Address' },
  { name: 'phone', label: 'Phone' },
  { name: 'coordinates', label: 'Coordinates', placeholder: '-6.7924, 39.2083' },
  { name: 'specialities', label: 'Specialities (comma-separated)', type: 'tags', sendEmptyArray: true },
  { name: 'services', label: 'Services (comma-separated)', type: 'tags', sendEmptyArray: true },
  { name: 'languages', label: 'Languages (comma-separated)', type: 'tags', sendEmptyArray: true, placeholder: 'English, Swahili' },
  { name: 'rating', label: 'Rating (0–5)', type: 'number', min: 0, max: 5, step: '0.1' },
  { name: 'hours', label: 'Hours', placeholder: '24/7' },
  { name: 'insurance', label: 'Insurance accepted' },
  { name: 'isEmergency', label: 'Emergency care available', type: 'checkbox', defaultValue: false },
];

export function AdminHospitals() {
  return (
    <AdminDirectoryManager
      apiClient={hospitalsApi}
      singularLabel="facility"
      pluralLabel="facilities"
      fields={HOSPITAL_FIELDS}
      getTitle={(h) => h.name}
      getSubtitle={(h) => `${h.city} · ${h.type}${h.phone ? ` · ${h.phone}` : ''}`}
      getBadge={(h) => (h.isEmergency ? { tone: 'danger', label: 'emergency' } : { tone: 'info', label: h.type })}
    />
  );
}

const TRANSPORT_FIELDS = [
  { name: 'route', label: 'Route name', required: true, placeholder: 'DAR – Zanzibar Fast Ferry' },
  { name: 'origin', label: 'Origin', required: true },
  { name: 'destination', label: 'Destination', required: true },
  { name: 'transitType', label: 'Transit type', type: 'select', required: true, defaultValue: 'bus', options: TRANSIT_TYPES },
  { name: 'operator', label: 'Operator' },
  { name: 'frequency', label: 'Frequency', placeholder: 'Every 30 mins' },
  { name: 'pricePerPerson', label: 'Fare per person', type: 'number', required: true, min: 0 },
  { name: 'currency', label: 'Currency', defaultValue: 'TZS' },
  { name: 'stops', label: 'Stops (comma-separated)', type: 'tags', sendEmptyArray: true },
  { name: 'headquarter', label: 'Headquarter' },
  { name: 'depot', label: 'Depot' },
  { name: 'schedule', label: 'Schedule' },
];

export function AdminTransport() {
  return (
    <AdminDirectoryManager
      apiClient={transportApi}
      singularLabel="route"
      pluralLabel="routes"
      fields={TRANSPORT_FIELDS}
      getTitle={(t) => t.route}
      getSubtitle={(t) => `${t.origin} → ${t.destination} · ${t.operator || t.transitType} · ${tzs(t.pricePerPerson)}`}
      getBadge={(t) => ({ tone: 'teal', label: t.transitType })}
    />
  );
}

const FLIGHT_FIELDS = [
  { name: 'airline', label: 'Airline', required: true },
  { name: 'flightNumber', label: 'Flight number', required: true, placeholder: 'PW721' },
  { name: 'origin', label: 'Origin IATA', required: true, placeholder: 'DAR' },
  { name: 'originCity', label: 'Origin city', required: true, placeholder: 'Dar es Salaam' },
  { name: 'destination', label: 'Destination IATA', required: true, placeholder: 'ZNZ' },
  { name: 'destinationCity', label: 'Destination city', required: true, placeholder: 'Zanzibar' },
  { name: 'departureDate', label: 'Departure date', type: 'date', required: true },
  { name: 'departureTime', label: 'Departure time', placeholder: '08:30', required: true },
  { name: 'arrivalTime', label: 'Arrival time', placeholder: '09:05', required: true },
  { name: 'duration', label: 'Duration', placeholder: '35m' },
  { name: 'stops', label: 'Stops', type: 'number', min: 0, max: 10, defaultValue: 0 },
  { name: 'stopsText', label: 'Stops text', placeholder: 'Non-stop' },
  { name: 'cabinClass', label: 'Cabin class', type: 'select', defaultValue: 'economy', options: CABIN_TYPES },
  { name: 'price', label: 'Price', type: 'number', required: true, min: 0 },
  { name: 'currency', label: 'Currency', defaultValue: 'TZS' },
  { name: 'baggage', label: 'Baggage', placeholder: '23kg checked' },
  { name: 'isAvailable', label: 'Available', type: 'checkbox', defaultValue: true },
];

export function AdminFlights() {
  return (
    <AdminDirectoryManager
      apiClient={flightsApi}
      singularLabel="flight"
      pluralLabel="flights"
      fields={FLIGHT_FIELDS}
      getTitle={(f) => `${f.airline} ${f.flightNumber}`}
      getSubtitle={(f) => `${f.departure?.airport || ''} → ${f.arrival?.airport || ''} · ${String(f.departure?.date || '').slice(0, 10)} · ${tzs(f.price)}`}
      getBadge={(f) => ({
        tone: f.available === false ? 'danger' : 'teal',
        label: f.available === false ? 'unavailable' : (f.cabin || 'economy'),
      })}
      toForm={(f) => ({
        airline: f.airline || '',
        flightNumber: f.flightNumber || '',
        origin: f.departure?.airport || '',
        originCity: f.departure?.city || '',
        destination: f.arrival?.airport || '',
        destinationCity: f.arrival?.city || '',
        departureDate: f.departure?.date ? String(f.departure.date).slice(0, 10) : '',
        departureTime: f.departure?.time || '',
        arrivalTime: f.arrival?.time || '',
        duration: f.duration || '',
        stops: f.stops ?? 0,
        stopsText: f.stopsText || '',
        cabinClass: f.cabin || 'economy',
        price: f.price ?? '',
        currency: f.currency || 'TZS',
        baggage: f.baggage || '',
        isAvailable: f.available !== false,
      })}
    />
  );
}
