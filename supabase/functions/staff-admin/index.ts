// Supabase Edge Function "staff-admin": lets a clinic admin add, deactivate, reactivate and change staff from staff.html,
// and reset their password. It holds the project's secret key, which must never be in the website, and
// checks every caller first: a valid sign-in belonging to an ACTIVE ADMIN in public.staff.
//
// FOR THE OWNER (once, after running supabase/setup.sql):
// 1. Supabase dashboard > Edge Functions > Deploy a new function > Via Editor.
// 2. Name it exactly: staff-admin
// 3. Replace the sample code with this whole file and press Deploy.
// 4. Open staff-admin > Details, turn OFF "Verify JWT" and Save. (This code checks the caller itself;
//    the built-in check can refuse sign-ins made with the newer signing keys.)
// No secrets to add: Supabase gives every function SUPABASE_URL and the secret key.

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*', // no cookies: every call must carry the admin's own access token
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const BAN = '876000h'; // about 100 years: the login stays shut until an admin reactivates it
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLES = ['admin', 'staff'];

type Row = { email: string; role: string; active: boolean; added_at: string | null; added_by: string | null };
type Login = { id: string; email?: string; last_sign_in_at?: string | null; banned_until?: string | null };

// A refusal with a short code the page turns into a message.
class Refuse {
  status: number;
  error: string;
  constructor(status: number, error: string) { this.status = status; this.error = error; }
}

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

export async function handle(req: Request, admin: SupabaseClient): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return reply(405, { error: 'method' });
  try {
    // 1. Who is calling? Auth checks the token itself (signature, expiry, signed-out sessions).
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    if (!token) throw new Refuse(401, 'not_signed_in');
    const { data: who, error: whoErr } = await admin.auth.getUser(token);
    const me = (who?.user?.email || '').trim().toLowerCase();
    if (whoErr || !me) throw new Refuse(401, 'not_signed_in');
    const mine = await staffRow(admin, me);
    if (!mine || !mine.active || mine.role !== 'admin') throw new Refuse(403, 'not_admin');

    // 2. What do they want?
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || '');
    if (action === 'list') return reply(200, { me, staff: await list(admin) });

    const email = String(body?.email ?? '').trim().toLowerCase();
    if (email.length > 254 || !EMAIL.test(email)) throw new Refuse(400, 'bad_email');

    if (action === 'add') {
      const role = String(body?.role || 'staff');
      if (!ROLES.includes(role)) throw new Refuse(400, 'bad_role');
      const password = checkPassword(body?.password);
      const row = await staffRow(admin, email);
      if (row && row.active) throw new Refuse(409, 'already_staff');
      const login = await findLogin(admin, email);
      if (login) {
        // A login that already exists (an old one, or someone who signed up with this email first) gets the password typed
        // here, so only the person given this password gets in.
        await authUpdate(admin, login.id, { ban_duration: 'none', password, email_confirm: true });
      } else {
        const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
        if (error) throw authRefusal(error);
      }
      await write(admin.from('staff').upsert(
        { email, role, active: true, added_at: new Date().toISOString(), added_by: me }, { onConflict: 'email' }));
      return reply(200, { ok: true, existing_login: !!login });
    }

    if (action === 'reset_password') {
      const password = checkPassword(body?.password);
      if (!(await staffRow(admin, email))) throw new Refuse(404, 'not_found');
      const login = await findLogin(admin, email);
      if (!login) throw new Refuse(404, 'no_login');
      await authUpdate(admin, login.id, { password });
      return reply(200, { ok: true });
    }

    if (action !== 'deactivate' && action !== 'reactivate' && action !== 'set_role') throw new Refuse(400, 'bad_action');
    const row = await staffRow(admin, email);
    if (!row) throw new Refuse(404, 'not_found');

    if (action === 'reactivate') {
      // No login: refuse, or the first stranger to sign up with this email would walk in. Add staff makes the login.
      const login = await findLogin(admin, email);
      if (!login) throw new Refuse(404, 'no_login');
      await write(admin.from('staff').update({ active: true }).eq('email', email));
      await authUpdate(admin, login.id, { ban_duration: 'none' });
      return reply(200, { ok: true, has_login: true });
    }

    // Deactivate or change a role: never your own row, and never the last active admin.
    if (email === me) throw new Refuse(400, 'self');
    if (action === 'set_role') {
      const role = String(body?.role || '');
      if (!ROLES.includes(role)) throw new Refuse(400, 'bad_role');
      if (row.active && row.role === 'admin' && role !== 'admin') await keepAnAdmin(admin, email);
      await write(admin.from('staff').update({ role }).eq('email', email));
      return reply(200, { ok: true });
    }
    if (row.active && row.role === 'admin') await keepAnAdmin(admin, email);
    // The row first: is_staff() then refuses their token at once. The ban stops new sign-ins and token refreshes.
    await write(admin.from('staff').update({ active: false }).eq('email', email));
    const login = await findLogin(admin, email);
    if (login) await authUpdate(admin, login.id, { ban_duration: BAN });
    return reply(200, { ok: true });
  } catch (e) {
    if (e instanceof Refuse) return reply(e.status, { error: e.error });
    console.error('staff-admin', e); // never logs a password: they are not in any error
    return reply(500, { error: 'server' });
  }
}

async function staffRow(admin: SupabaseClient, email: string): Promise<Row | null> {
  const { data, error } = await admin.from('staff').select('email, role, active, added_at, added_by').eq('email', email);
  if (error) throw error;
  return (data && data[0]) || null;
}

async function list(admin: SupabaseClient) {
  const { data, error } = await admin.from('staff').select('email, role, active, added_at, added_by').order('email');
  if (error) throw error;
  const logins = await allLogins(admin);
  return (data as Row[]).map((r) => {
    const u = logins.get(r.email.toLowerCase());
    return {
      ...r,
      has_login: !!u,
      last_sign_in_at: u?.last_sign_in_at || null,
      disabled: !!u?.banned_until && Date.parse(u.banned_until) > Date.now(),
    };
  });
}

// shortcut: reads every login to find one email (no lookup-by-email in the admin API); fine for a clinic's handful of staff.
async function allLogins(admin: SupabaseClient): Promise<Map<string, Login>> {
  const out = new Map<string, Login>();
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    for (const u of data.users as Login[]) if (u.email) out.set(u.email.toLowerCase(), u);
    if (!data.users.length) break;
  }
  return out;
}

async function findLogin(admin: SupabaseClient, email: string): Promise<Login | null> {
  return (await allLogins(admin)).get(email) || null;
}

async function authUpdate(admin: SupabaseClient, id: string, attrs: { ban_duration?: string; password?: string; email_confirm?: boolean }) {
  const { error } = await admin.auth.admin.updateUserById(id, attrs);
  if (error) throw authRefusal(error);
}

// shortcut: two admins demoting each other in the same instant could both pass; the owner can fix it with the make-admin line in setup.sql.
async function keepAnAdmin(admin: SupabaseClient, except: string) {
  const { data, error } = await admin.from('staff').select('email').eq('active', true).eq('role', 'admin');
  if (error) throw error;
  if (!(data as { email: string }[]).some((r) => r.email !== except)) throw new Refuse(409, 'last_admin');
}

function checkPassword(p: unknown): string {
  const s = typeof p === 'string' ? p : '';
  if (s.length < 10 || s.length > 72) throw new Refuse(400, 'bad_password');
  return s;
}

function authRefusal(error: { code?: string; status?: number }): Refuse {
  if (error.code === 'weak_password') return new Refuse(400, 'weak_password');
  return new Refuse(502, 'auth_error');
}

async function write(q: PromiseLike<{ error: unknown }>) {
  const { error } = await q;
  if (error) throw error;
}

if (typeof Deno !== 'undefined') {
  const secrets = Deno.env.get('SUPABASE_SECRET_KEYS'); // new keys: {"default": "sb_secret_..."}
  const key: string = (secrets && JSON.parse(secrets).default) || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  const admin = createClient(Deno.env.get('SUPABASE_URL') || '', key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  Deno.serve((req: Request) => handle(req, admin));
}
