/* Talking to Supabase with plain fetch; supabase/setup.sql decides what a signed-in staff member may do.
   The sign-in lives only in this module's memory, never in sessionStorage, localStorage or a cookie:
   leaving the page signs out, and nothing is left behind in the browser for the next person. */
const BK = window.VN_BOOKING || {};
export const on = !!(BK.url && BK.anonKey);
const base = on ? BK.url.replace(/\/+$/, '') : '';

let session = null, refreshing = null, epoch = 0;
try { sessionStorage.removeItem('vnStaffSession'); } catch { /* kept by an older version of this page */ }

function keep(s) {
  session = {
    access_token: s.access_token, refresh_token: s.refresh_token,
    expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600),
    email: s.user?.email || session?.email || ''
  };
}

export function drop() { session = null; refreshing = null; epoch++; }

// A reply that arrives after sign-out never settles, so nothing reappears behind the sign-in form.
function stillIn(p) {
  const e = epoch, never = () => new Promise(() => {});
  return p.then(r => e === epoch ? r : never(), x => { if (e === epoch) throw x; return never(); });
}

/* fetch + JSON. Rejects with the error body plus .status (PostgREST: code/message; GoTrue: error_code/msg),
   or with the browser's TypeError when the network fails. */
async function call(method, path, token, body, prefer) {
  const headers = { apikey: BK.anonKey, 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (prefer) headers.Prefer = prefer;
  const r = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text();
  let j = null;
  try { j = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
  if (!r.ok) throw Object.assign(j && typeof j === 'object' ? j : {}, { status: r.status });
  return j;
}

const logout = t => call('POST', '/auth/v1/logout?scope=local', t).catch(() => { /* the token expires on its own */ });

// A session that arrives after the person has left is revoked, not kept.
function accept(s, e) {
  if (e !== epoch) { logout(s.access_token); return new Promise(() => {}); }
  keep(s);
  return s;
}

// A valid access token, refreshed a minute before it runs out (one refresh at a time).
function token() {
  if (!session) return Promise.reject({ status: 401 });
  if (session.expires_at - 60 > Date.now() / 1000) return Promise.resolve(session.access_token);
  const e = epoch;
  refreshing = refreshing || call('POST', '/auth/v1/token?grant_type=refresh_token', null, { refresh_token: session.refresh_token })
    .then(s => accept(s, e)).then(s => { refreshing = null; return s.access_token; },
      x => { if (e === epoch) refreshing = null; throw x.status ? { status: 401 } : x; });
  return refreshing;
}

const authed = (method, path, body, prefer) => stillIn(token().then(t => call(method, path, t, body, prefer)));

export const api = (method, path, body) => authed(method, '/rest/v1/' + path, body, method === 'GET' ? null : 'return=representation');
export const teamCall = body => authed('POST', '/functions/v1/staff-admin', body);
export const updateMe = body => authed('PUT', '/auth/v1/user', body);

// Resolves with the login's email and when it last opened the Bookings tab.
export async function signIn(email, password) {
  const e = epoch;
  const s = await accept(await call('POST', '/auth/v1/token?grant_type=password', null, { email, password }), e);
  return { email: session.email, seenAt: s.user?.user_metadata?.bookings_seen_at || '' };
}

export function signOut() {
  const t = session?.access_token;
  drop();
  if (t) logout(t);
}

// Leaving the page: keepalive lets the sign-out request finish after the page is gone.
export function leave() {
  const t = session?.access_token;
  drop();
  if (t) fetch(base + '/auth/v1/logout?scope=local', { method: 'POST', keepalive: true, headers: { apikey: BK.anonKey, Authorization: 'Bearer ' + t } })
    .catch(() => { /* the access token runs out on its own */ });
}
