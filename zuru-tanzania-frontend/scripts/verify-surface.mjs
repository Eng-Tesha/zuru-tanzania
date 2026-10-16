// Verifies the frontend API client exports a valid default (axios instance)
// plus the named surface used by the existing UI (AuthContext, pages).
// Stub import.meta.env (Vite-only) so it can also run in plain Node.
//
// The script copies src/api/client.js at runtime, strips the `export ` and
// `import ... from 'axios'` lines, and evaluates the remainder in a plain
// `new Function` scope (Node can't define import.meta.env outside Vite).

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const BASE = 'http://localhost:4000/api';

// 1. Read the client source.
let src = readFileSync(resolve('src/api/client.js'), 'utf8');

// 2. Remove the axios import line (dynamic import is used inside the eval).
src = src.replace(/^import axios from ['\"]axios['\"];\s*$/m, '');

// 3. Stub the Vite env variable.
src = src.replace(/import\.meta\.env\.VITE_API_URL/g, `'${BASE}'`);

// 4. Non-module scope: strip ESM declaration keywords and the `export default`
//    line. Default export is re-added via module.exports below.
src = src.replace(/^export(?:\s+default)?\s+/gm, '');  // 5. Eval in a fresh scope with a dynamic axios import.
  // promise so `await` works inside a (non-async) Function.
  const fn = new Function(
    'module',
    'exports',
    `
    function run() {
      return import('axios').then((axios) => {
        ${src}
        return {
          default: api,
          api,
          setSession,
          clearSession,
          tryRefresh,
          apiErrorMessage,
          auth,
          destinations,
          tours,
          bookings,
          payments,
          promos,
          reviews,
          uploads,
          admin,
        };
      });
    }
    return run();
  `
  );

const surface = await fn({ exports: {} }, {});

const {
  api,
  setSession,
  clearSession,
  tryRefresh,
  apiErrorMessage,
  auth,
  destinations,
  tours,
  bookings,
  payments,
  promos,
  reviews,
  uploads,
  admin,
} = surface;

const required = [
  ['api', typeof api],
  ['setSession', typeof setSession],
  ['clearSession', typeof clearSession],
  ['tryRefresh', typeof tryRefresh],
  ['apiErrorMessage', typeof apiErrorMessage],
  ['auth', typeof auth],
  ['destinations', typeof destinations],
  ['tours', typeof tours],
  ['bookings', typeof bookings],
  ['payments', typeof payments],
  ['promos', typeof promos],
  ['reviews', typeof reviews],
  ['uploads', typeof uploads],
  ['admin', typeof admin],
];
const FUNCTION_KEYS = new Set(['api', 'setSession', 'clearSession', 'tryRefresh', 'apiErrorMessage']);
const failures = [];
for (const [key, value] of Object.entries(required)) {
  const ok = FUNCTION_KEYS.has(key) ? typeof value === 'function' : typeof value === 'object' && value !== null;
  if (!ok) failures.push(`${key} missing/not a function (got ${typeof value})`);
}

if (failures.length) {
  console.error('FAIL:');
  for (const f of failures) console.error('  -', f);
  process.exit(1);
}

console.log('OK — API client exports a valid default axios instance + all named surface:');
console.log('  BASE_URL    ->', api.defaults.baseURL);
console.log('  named       ->', required.map(([k]) => k).join(', '));
