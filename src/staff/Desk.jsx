/* The signed-in app: its menu, one screen at a time, the details panel and the Add / Move / Cancel dialog.
   Every screen stays mounted while another shows, so its date, search and unsaved typing are still there. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AppShell } from '@astryxdesign/core/AppShell';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { SideNav, SideNavItem } from '@astryxdesign/core/SideNav';
import { VisuallyHidden } from '@astryxdesign/core/VisuallyHidden';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import { api, updateMe } from './api.js';
import { S, T } from './text.js';
import { ICONS, LangSwitch, today, useText } from './ui.jsx';
import { DetailsPanel } from './booking.jsx';
import { Day } from './Day.jsx';
import { ClosedDates } from './ClosedDates.jsx';
import { Tickets } from './Tickets.jsx';
import { BookingDialog } from './BookingDialog.jsx';
import { Team } from './Team.jsx';
import { ChangePassword } from './ChangePassword.jsx';

const COLS = 'id,slot_date,slot_time,doctor,kind,name,phone,ref,patient_status,appt_type,type_detail,scan,payment,consented_at,created_at';

// Online bookings (consent ticked) still to come, made after this login last opened Bookings.
const unseen = (rows, seenAt) => rows.filter(r => r.consented_at && r.slot_date >= today() && (!seenAt || Date.parse(r.created_at) > Date.parse(seenAt)));

// Focuses the first match. While the panel slides out it still holds the page, so try again when it has closed.
function focusOn(selectors) {
  const el = selectors.map(q => q && document.querySelector(q)).find(Boolean);
  el?.focus();
  if (el && document.activeElement !== el) document.querySelector('dialog:modal')?.addEventListener('close', () => focusOn(selectors), { once: true });
}

export function Desk({ user, date, setDate, onExpired, onSignOut }) {
  const t = useText();
  const wide = useMediaQuery('(min-width: 768px)');
  const [screen, setScreen] = useState('day');
  const [admin, setAdmin] = useState(user.admin);
  const [msg, setMsg] = useState(null); // { pair, bad }
  const [day, setDay] = useState(null); // the chosen date's rows, null while loading
  const [tickets, setTickets] = useState(null);
  const [closed, setClosed] = useState(null);
  const [open, setOpen] = useState(null); // the booking in the details panel
  const [ask, setAsk] = useState(null); // the open Add / Move / Cancel dialog
  // at: the newest created_at seen, kept in this login's Supabase user metadata (a reminder only, never a permission).
  const [seen, setSeen] = useState({ at: user.seenAt, fresh: {} });
  const now = useRef({});
  now.current = { ...now.current, screen, date, seen, busy: !!(open || ask) };
  const focusNext = useRef(null); // selectors, best first: what to focus when the changed rows are drawn, because the button that was pressed is gone

  const say = (pair, bad) => setMsg({ pair, bad });

  // Any failed request: signed out, not staff, a clash, or no connection.
  function fail(e) {
    if (e?.status === 401) onExpired();
    else if (e?.status === 403) onSignOut(T.notStaff);
    else say(e?.code === '23505' ? T.taken : T.offline, true);
  }

  function loadDay(focus, quiet) {
    const d = now.current.date;
    if (!d) return;
    api('GET', `bookings?select=${COLS}&state=eq.booked&slot_date=eq.${d}&order=slot_time`)
      .then(rows => {
        if (now.current.date !== d || (quiet && now.current.busy)) return; // the date changed while we waited, or something is open over the old rows
        if (focus) focusNext.current = focus;
        setDay(rows);
      }, e => { if (!quiet || e?.status === 401 || e?.status === 403) fail(e); });
  }

  // From 30 days back (all the database keeps), so a search finds recent past bookings too.
  function loadTickets(quiet, focus) {
    api('GET', `bookings?select=${COLS}&state=eq.booked&kind=eq.patient&slot_date=gte.${window.malaysiaNow(-30).slice(0, 10)}&order=slot_date,slot_time`)
      .then(rows => { if (focus) focusNext.current = focus; setTickets(rows); if (now.current.screen === 'list') markSeen(rows); },
        e => { if (!quiet || e?.status === 401 || e?.status === 403) fail(e); });
  }

  // Bookings is open: what is new now is seen. Tagged "New" for the rest of this visit.
  function markSeen(rows) {
    const { at, fresh } = now.current.seen, news = unseen(rows, at);
    if (!news.length) return;
    const newest = news.map(r => r.created_at).reduce((a, b) => Date.parse(b) > Date.parse(a) ? b : a);
    now.current.seen = { at: newest, fresh: { ...fresh, ...Object.fromEntries(news.map(r => [r.id, true])) } };
    setSeen(now.current.seen);
    updateMe({ data: { bookings_seen_at: newest } }).catch(() => { /* not saved: the count comes back on the next sign-in, nothing else breaks */ });
  }

  const loadClosed = () => api('GET', 'closed_dates?select=day&order=day').then(rows => setClosed(rows.map(r => r.day)), fail);

  // After any change both views are redrawn, and the focus goes to the booking, or to where it was.
  function reload({ ticket, r, key }) {
    loadDay(!ticket && [r && `#staff-slots [data-open="${r.id}"]`, `#staff-slots [data-key="${key}"]`, '#staff-h-day']);
    loadTickets(false, ticket && [`#staff-tickets [data-open="${r.id}"]`, '#staff-h-list']);
  }
  function saved(p, c) { p.then(() => say(T.saved), fail).then(() => reload(c)); }

  useEffect(() => { setDay(null); loadDay(); }, [date]);
  useEffect(() => {
    loadTickets();
    loadClosed();
    const refresh = () => { if (!document.hidden) { loadTickets(true); loadDay(null, true); } };
    const timer = setInterval(refresh, window.VN_STAFF_REFRESH_MS || 60000); // shortcut: polling, not realtime; fine for a clinic
    document.addEventListener('visibilitychange', refresh);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, []);

  useLayoutEffect(() => {
    const wanted = focusNext.current;
    focusNext.current = null;
    if (wanted && !ask) focusOn(wanted);
  }, [day, tickets]);

  // "Saved." has said its piece after a few seconds; errors stay until the next action.
  useEffect(() => {
    if (!msg || msg.bad) return;
    const timer = setTimeout(() => setMsg(null), 6000);
    return () => clearTimeout(timer);
  }, [msg]);

  function go(next) {
    setScreen(next);
    if (next !== 'list') return;
    if (tickets) markSeen(tickets);
    now.current.screen = next;
    loadTickets();
  }

  function act(c) {
    if (c.act === 'block') saved(api('POST', 'bookings', { slot_date: c.date, slot_time: c.slot, doctor: c.doctor, kind: 'block' }), c);
    else if (c.act === 'unblock') saved(api('DELETE', 'bookings?id=eq.' + c.r.id), c);
    else setAsk(c);
  }

  const count = screen === 'list' || !tickets ? 0 : unseen(tickets, seen.at).length;
  const isNew = r => !!seen.fresh[r.id] || unseen([r], seen.at).length > 0;

  const places = [['day', S.schedule], ['list', S.bookings], ['closed', S.closedDates], admin && ['team', S.staff], ['account', S.account]].filter(Boolean);
  const badge = id => id === 'list' && count > 0 && <span id="staff-new"><Badge variant="error" label={count} aria-hidden="true" /><VisuallyHidden>, {count}{t(T.newCount)}</VisuallyHidden></span>;
  const title = t(places.find(p => p[0] === screen)[1]);
  useEffect(() => { document.title = title + ' | Klinik VN Medic'; }, [title]);

  const me = (
    <div className="staff-me">
      <p>{t(S.signedInAs)}<strong id="staff-who">{user.email}</strong></p>
      <div className="staff-me-row"><LangSwitch /><Button id="staff-out" size="sm" variant="ghost" label={t(S.signOut)} onClick={() => onSignOut()} /></div>
      <a id="staff-home" href="index.html">{t(S.backToSite)}</a>
    </div>
  );
  const view = (id, label, children) => (
    <section id={'staff-panel-' + id} className={'staff-screen staff-screen-' + id} aria-labelledby={'staff-h-' + id} hidden={screen !== id}>
      <header className="staff-head"><h1 id={'staff-h-' + id} tabIndex={-1}>{t(label)}</h1></header>
      <div className="staff-body">{children}</div>
    </section>
  );
  const dialog = ask && <BookingDialog ask={ask} onClose={() => setAsk(null)} onDone={error => {
    setAsk(null);
    setOpen(null);
    if (error === T.gone) say(T.gone, true); else if (error) fail(error); else say(T.saved);
    reload(ask);
  }} />;

  return (
    <div id="staff-app">
      <AppShell variant="section" mobileNav={false} contentPadding={0} className="staff-shell" sideNav={wide && (
        <SideNav aria-label={t(S.menu)} footer={me} header={<img className="staff-logo" src="assets/img/logo-transparent-small.png" alt="Klinik VN Medic" width="292" height="176" />}>
          {places.map(([id, label]) => <SideNavItem key={id} id={'staff-tab-' + id} icon={ICONS[id]} label={t(label)} isSelected={screen === id} onClick={() => go(id)} endContent={badge(id)} />)}
        </SideNav>
      )}>
        {view('day', S.schedule, <Day {...{ date, wide, isNew, act, tickets }} rows={day} closed={closed || []} open={setOpen} setDate={d => { setMsg(null); setDate(d); }} />)}
        {view('list', S.bookings, <Tickets rows={tickets} frozen={!!(ask || open)} fresh={seen.fresh} open={setOpen} />)}
        {view('closed', S.closedDates, <ClosedDates days={closed} load={loadClosed} say={say} fail={fail} />)}
        {admin && view('team', S.staff, <Team say={say} fail={fail} onNotAdmin={() => { setAdmin(false); setScreen('day'); }} />)}
        {view('account', S.account, <>{wide ? <p className="staff-account-me">{t(S.signedInAs)} <strong>{user.email}</strong></p> : me}<ChangePassword fail={fail} /></>)}
      </AppShell>

      {!wide && (
        <nav className="staff-bottom" aria-label={t(S.menu)}>
          {places.map(([id, label]) => { const Icon = ICONS[id]; return (
            <button key={id} type="button" id={'staff-tab-' + id} aria-current={screen === id ? 'page' : undefined} onClick={() => go(id)}><Icon />{t(label)}{badge(id)}</button>
          ); })}
        </nav>
      )}

      <div id="staff-msg" role="status">
        {msg && <Banner key={msg.pair[0]} status={msg.bad ? 'error' : 'success'} title={t(msg.pair)} elevation="med" isDismissable onDismiss={() => setMsg(null)} />}
      </div>

      <DetailsPanel booking={open} isNew={isNew} wide={wide} onClose={() => setOpen(null)} act={act}>{open && dialog}</DetailsPanel>
      {!open && dialog}
    </div>
  );
}
