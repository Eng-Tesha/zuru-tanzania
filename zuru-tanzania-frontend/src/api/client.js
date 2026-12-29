import axios from 'axios';

// ---------------------------------------------------------------------------
// Zuru Tanzania — frontend API client
//
// Runs on http://localhost:5173 (or 3000). During development Vite proxies
// /api to the backend (http://localhost:4000) so the browser only ever speaks
// to one origin. In production the same module is used against a same-origin
// or deployed API base URL — set VITE_API_URL before building.
//
// Backend response contract (see backend README):
//   single:  { "data": { ... } }
//   list:    { "data": [ ... ], "meta": { page, limit, total, totalPages } }
//   error:   { "error": { "code", "message", "details": [ { "path", "message" } ] } }
//
// Auth contract:
//   login/register/google -> { accessToken, refreshToken, user }
//   refresh               -> { accessToken, refreshToken }
//   me                    -> { user: { id, name, email, phone, role, avatarUrl, emailVerified } }
//   tokens                -> accessToken lives in memory; refreshToken lives in localStorage
// ---------------------------------------------------------------------------

const BASE_URL = import.meta.env.VITE_API_URL || '/api';

let accessToken = null;
let onAuthChange = () => {};
let refreshPromise = null;

export const setOnAuthChange = (fn) => { onAuthChange = fn; };

export const getAccessToken = () => accessToken;

/** Persist the session. Called by AuthContext after a successful login/refresh. */
export function setSession({ accessToken: at, refreshToken: rt } = {}) {
  accessToken = at || null;
  if (rt) localStorage.setItem('zuru_refresh_token', rt);
}

/** Clear the session (logout). */
export function clearSession() {
  accessToken = null;
  localStorage.removeItem('zuru_refresh_token');
}

/** axios instance with the resolved base URL. Exported as the default so pages
 *  can write `import api from '../api/client'`. */
export const api = axios.create({
  baseURL: BASE_URL,
  timeout: Number(process.env.NODE_ENV === 'test' ? 0 : 15000),
});

/** Attach the current access token to every request. */
api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

/**
 * Turn a stored refresh token into a live access token.
 * Backend: POST /auth/refresh  { refreshToken } -> { accessToken, refreshToken }
 */
export async function tryRefresh() {
  const refreshToken = localStorage.getItem('zuru_refresh_token');
  if (!refreshToken) throw new Error('No refresh token');
  const { data } = await axios.post(`${BASE_URL}/auth/refresh`, { refreshToken });
  setSession(data);
  return data.accessToken;
}

/**
 * Normalise the backend error shape { error: { code, message, details? } } into a
 * single human-readable string. Used by every page after an API call fails.
 */
function apiErrorMessage(err, fallback = 'Something went wrong') {
  const data = err?.response?.data;
  if (data?.error?.details?.length) {
    return data.error.details.map((d) => d.message).join('; ');
  }
  return data?.error?.message || err.message || fallback;
}

export { apiErrorMessage };

// ---------------------------------------------------------------------------
// Global response interceptor: turn a 401 into a token refresh, then retry once.
// ---------------------------------------------------------------------------
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const { config, response } = error;

    // Only retry once per request, only on 401, only when we haven't already.
    if (response?.status === 401 && !config._retried && config.url !== '/auth/refresh') {
      config._retried = true;
      try {
        // A concurrent refresh should reuse the same promise.
        refreshPromise = refreshPromise || tryRefresh();
        const newToken = await refreshPromise;
        refreshPromise = null;
        config.headers.Authorization = `Bearer ${newToken}`;
        return api(config);
      } catch {
        // Refresh genuinely failed (invalid/expired/revoked token).
        refreshPromise = null;
        clearSession();
        onAuthChange(null);
      }
    }

    return Promise.reject(error);
  }
);

// ---------------------------------------------------------------------------
// Typed endpoint modules (mirror the backend /api/* surface).
// ---------------------------------------------------------------------------
export const config = {
  get: () => api.get('/config'),
};

export const auth = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  register: (payload) => api.post('/auth/register', payload),
  google: (credential) => api.post('/auth/google', { credential }),
  logout: (refreshToken) => api.post('/auth/logout', { refreshToken }),
  logoutAll: () => api.post('/auth/logout-all'),
  refresh: (refreshToken) => api.post('/auth/refresh', { refreshToken }),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (token, password) => api.post('/auth/reset-password', { token, password }),
  verifyEmailSend: () => api.post('/auth/verify-email/send'),
  verifyEmail: (token) => api.post('/auth/verify-email', { token }),
  me: (token) => api.get('/auth/me', { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
  updateProfile: (payload, token) =>
    api.patch('/auth/me', payload, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
  changePassword: (payload, token) =>
    api.post('/auth/change-password', payload, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }),
};

export const destinations = {
  list: (params) => api.get('/destinations', { params }),
  regions: () => api.get('/destinations/regions'),
  get: (slug) => api.get(`/destinations/${slug}`),
  create: (payload, token) => api.post('/destinations', payload, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
  update: (id, payload, token) => api.patch(`/destinations/${id}`, payload, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
  delete: (id, token) => api.delete(`/destinations/${id}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
};

export const tours = {
  list: (params) => api.get('/tours', { params }),
  get: (slug) => api.get(`/tours/${slug}`),
  create: (payload, token) => api.post('/tours', payload, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
  update: (id, payload, token) => api.patch(`/tours/${id}`, payload, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
  delete: (id, token) => api.delete(`/tours/${id}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
  departures: (tourId, payload, token) => api.post(`/tours/${tourId}/departures`, payload, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
  deleteDeparture: (tourId, departureId, token) => api.delete(`/tours/${tourId}/departures/${departureId}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
  priceTiers: (tourId, payload, token) => api.post(`/tours/${tourId}/price-tiers`, payload, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
  deletePriceTier: (tourId, tierId, token) => api.delete(`/tours/${tourId}/price-tiers/${tierId}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
  reviews: (tourId) => api.get(`/tours/${tourId}/reviews`),
  addReview: (tourId, payload, token) => api.put(`/tours/${tourId}/reviews`, payload, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
};

export const bookings = {
  create: (payload, token) => api.post('/bookings', payload, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
  mine: (params) => api.get('/bookings/mine', { params }),
  get: (id) => api.get(`/bookings/${id}`),
  updateTravellers: (id, payload, token) => api.put(`/bookings/${id}/travellers`, payload, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
  cancel: (id) => api.post(`/bookings/${id}/cancel`),
  complete: (id, token) => api.post(`/bookings/${id}/complete`, {}, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
  managed: (params) => api.get('/bookings/managed', { params }),
};

export const payments = {
  create: (payload, token) => api.post('/payments', payload, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
  booking: (bookingId) => api.get(`/payments/booking/${bookingId}`),
  webhook: (payload) => api.post('/payments/webhook', payload),
  refresh: (id, token) => api.post(`/payments/${id}/refresh`, {}, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
  refund: (id, reason, token) =>
    api.post(`/payments/${id}/refund`, reason ? { reason } : {}, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
  mockComplete: (id, payload) => api.post(`/payments/${id}/mock-complete`, payload),
  callbacks: {
    selcom: (payload) => api.post('/payments/callback/selcom', payload),
    pesapal: (payload) => api.post('/payments/callback/pesapal', payload),
    mpesa: (token, payload) => api.post(`/payments/callback/mpesa/${token}`, payload),
  },
};

export const promos = {
  list: (params, token) => api.get('/promos', { params, ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}) }),
  validate: (payload) => api.post('/promos/validate', payload),
  create: (payload, token) => api.post('/promos', payload, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
  update: (id, payload, token) => api.patch(`/promos/${id}`, payload, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
  delete: (id, token) => api.delete(`/promos/${id}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
};

export const reviews = {
  delete: (id, token) => api.delete(`/reviews/${id}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
};

// Multipart image upload. Pass a File, an array of Files, or a prebuilt FormData.
// The backend expects the multipart field name `images` (max 5 files).
export const uploads = {
  upload: (kind, ownerId, files) => {
    let form;
    if (typeof FormData !== 'undefined' && files instanceof FormData) {
      form = files;
    } else {
      form = new FormData();
      const list = Array.isArray(files) ? files : [files];
      for (const file of list) {
        if (file) form.append('images', file);
      }
    }
    return api.post(`/uploads/${kind}/${ownerId}`, form);
  },
  delete: (id, token) => api.delete(`/uploads/${id}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
};

export const admin = {
  stats: (token) => api.get('/admin/stats', { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
  users: (params, token) => api.get('/admin/users', { params }, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
  payments: (params, token) => api.get('/admin/payments', { params }, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
  updateUser: (id, payload, token) => api.patch(`/admin/users/${id}`, payload, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
  expireBookings: (token) => api.post('/admin/maintenance/expire-bookings', {}, { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
  flights: (token) => api.get('/flights', token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
  hotels: (token) => api.get('/hotels', token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
  restaurants: (token) => api.get('/restaurants', token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
  hospitals: (token) => api.get('/hospitals', token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
  transport: (token) => api.get('/transport', token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
};

export const hotels = {
  list: (params) => api.get('/hotels', { params }),
  get: (idOrSlug) => api.get(`/hotels/${idOrSlug}`),
  rooms: (idOrSlug) => api.get(`/hotels/${idOrSlug}/rooms`),
  reserve: (payload) => api.post('/hotels/reservations', payload),
  myReservations: () => api.get('/hotels/reservations/mine'),
  cancelReservation: (id) => api.post(`/hotels/reservations/${id}/cancel`),
  create: (payload) => api.post('/hotels', payload),
  update: (idOrSlug, payload) => api.patch(`/hotels/${idOrSlug}`, payload),
  delete: (idOrSlug) => api.delete(`/hotels/${idOrSlug}`),
};

export const restaurants = {
  list: (params) => api.get('/restaurants', { params }),
  get: (idOrSlug) => api.get(`/restaurants/${idOrSlug}`),
  reserve: (idOrSlug, payload) => api.post(`/restaurants/${idOrSlug}/reservations`, payload),
  myReservations: () => api.get('/restaurants/reservations/mine'),
  cancelReservation: (id) => api.post(`/restaurants/reservations/${id}/cancel`),
  create: (payload) => api.post('/restaurants', payload),
  update: (idOrSlug, payload) => api.patch(`/restaurants/${idOrSlug}`, payload),
  delete: (idOrSlug) => api.delete(`/restaurants/${idOrSlug}`),
};

export const places = {
  list: (params) => api.get('/places', { params }),
  get: (idOrSlug) => api.get(`/places/${idOrSlug}`),
  images: (idOrSlug) => api.get(`/places/${idOrSlug}/images`),
  create: (payload) => api.post('/places', payload),
  update: (idOrSlug, payload) => api.patch(`/places/${idOrSlug}`, payload),
  delete: (idOrSlug) => api.delete(`/places/${idOrSlug}`),
};

export const hospitals = {
  list: (params) => api.get('/hospitals', { params }),
  get: (idOrSlug) => api.get(`/hospitals/${idOrSlug}`),
  create: (payload) => api.post('/hospitals', payload),
  update: (idOrSlug, payload) => api.patch(`/hospitals/${idOrSlug}`, payload),
  delete: (idOrSlug) => api.delete(`/hospitals/${idOrSlug}`),
};

export const transport = {
  list: (params) => api.get('/transport', { params }),
  get: (id) => api.get(`/transport/${id}`),
  create: (payload) => api.post('/transport', payload),
  update: (id, payload) => api.patch(`/transport/${id}`, payload),
  delete: (id) => api.delete(`/transport/${id}`),
};

export const flights = {
  list: (params) => api.get('/flights', { params }),
  get: (id) => api.get(`/flights/${id}`),
  create: (payload) => api.post('/flights', payload),
  update: (id, payload) => api.patch(`/flights/${id}`, payload),
  delete: (id) => api.delete(`/flights/${id}`),
};

export const wishlists = {
  list: () => api.get('/wishlists'),
  add: ({ itemType, itemId }) => api.post('/wishlists', { itemType, itemId }),
  remove: (id) => api.delete(`/wishlists/${id}`),
  removeItem: (itemType, itemId) => api.delete(`/wishlists/item/${itemType}/${itemId}`),
};

export const chat = {
  send: (payload) => api.post('/chat', payload),
  conversations: () => api.get('/chat/conversations'),
  deleteConversation: (id) => api.delete(`/chat/conversations/${id}`),
  health: () => api.get('/chat/health'),
};

// Default export is the axios instance, matching the existing UI import
// `import api from '../api/client'`.
export default api;
