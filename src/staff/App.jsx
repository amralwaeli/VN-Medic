/* Sign-in form, or the desk. Signing out unmounts the desk, so nothing of the last person's patients stays in the page. */
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Theme } from '@astryxdesign/core/theme';
import { InternationalizationProvider } from '@astryxdesign/core/i18n';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Button } from '@astryxdesign/core/Button';
import { api, drop, leave, on, signIn, signOut } from './api.js';
import { theme } from './theme.js';
import { S, T } from './text.js';
import { FormError, LangSwitch, MS, today, useLang, useText } from './ui.jsx';
import { Desk } from './Desk.jsx';

export function App() {
  const ms = useLang() === 'ms';
  return (
    <Theme theme={theme} mode="light">
      <InternationalizationProvider locale={ms ? 'ms-MY' : 'en-GB'} overrides={{ 'ms-MY': MS }}><Session /></InternationalizationProvider>
    </Theme>
  );
}

function Session() {
  const [user, setUser] = useState(null); // { email, seenAt, admin }
  const [error, setError] = useState(on ? null : T.notSetUp);
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [date, setDate] = useState('');

  const end = reason => { signOut(); setUser(null); setPass(''); setError(reason || null); };
  const expired = () => { drop(); end(T.expired); };

  useEffect(() => {
    if (!on) return;
    // Leaving the page signs out. flushSync: the browser may keep a copy of the page for Back, and it must hold no patients or password.
    const hide = () => { leave(); flushSync(() => end()); };
    const show = e => { if (e.persisted) end(); };
    window.addEventListener('pagehide', hide);
    window.addEventListener('pageshow', show);
    return () => { window.removeEventListener('pagehide', hide); window.removeEventListener('pageshow', show); };
  }, []);

  // Make sure the account is active staff, then show the day (and the Staff screen to admins).
  async function start(me) {
    try {
      const [staff, admin] = await Promise.all([api('POST', 'rpc/is_staff', {}), api('POST', 'rpc/is_admin', {}).catch(e => {
        if (e?.status === 404) return false; // database not updated yet: bookings still work, no Staff screen
        throw e;
      })]);
      if (staff !== true) return end(T.notStaff);
      setError(null);
      setDate(d => d || today());
      setUser({ ...me, admin: admin === true });
    } catch (e) {
      if (e?.status === 401) expired(); else end(e?.status === 403 ? T.notStaff : T.offline);
    }
  }

  if (user) return <Desk user={user} date={date} setDate={setDate} onExpired={expired} onSignOut={end} />;
  return <Login {...{ email, setEmail, pass, setPass, error, setError }} onSignedIn={me => { setPass(''); return start(me); }} />;
}

function Login({ email, setEmail, pass, setPass, error, setError, onSignedIn }) {
  const t = useText();
  const emailRef = useRef(null), passRef = useRef(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!on) return setError(T.notSetUp);
    const who = email.trim();
    if (!who || !pass) { setError(T.required); (who ? passRef : emailRef).current.focus(); return; }
    setError(null);
    setBusy(true);
    try {
      await onSignedIn(await signIn(who, pass));
    } catch (err) {
      setError(err?.error_code === 'user_banned' ? T.deactivated : err?.status === 400 ? T.wrong : err?.status === 429 ? T.slowDown : T.offline);
    }
    setBusy(false);
  }
  useEffect(() => { document.title = t(S.pageTitle); }, [t(S.pageTitle)]);
  const missing = v => error === T.required && !v.trim() ? { type: 'error' } : undefined;

  return (
    <div className="staff-door">
      <div className="staff-door-photo"><img src="assets/img/gallery/clinic-entrance.webp" alt={t(S.entrance)} width="810" height="1080" /></div>
      <header><a href="index.html">{t(S.backToSite)}</a><LangSwitch /></header>
      <main>
        <img className="staff-logo" src="assets/img/logo-transparent-small.png" alt="Klinik VN Medic" width="292" height="176" />
        <h1>{t(S.signIn)}</h1>
        <p>{t(S.staffOnly)}</p>
        <form id="staff-login" noValidate onSubmit={submit}>
          <FormLayout>
            <TextInput ref={emailRef} id="staff-email" htmlName="email" type="email" autoComplete="username" size="lg" width="100%" label={t(S.email)} value={email} onChange={setEmail} status={missing(email)} />
            <TextInput ref={passRef} id="staff-pass" htmlName="password" type="password" autoComplete="current-password" size="lg" width="100%" label={t(S.password)} value={pass} onChange={setPass} status={missing(pass)} />
            <FormError id="staff-login-error" pair={error} />
            <Button type="submit" variant="primary" size="lg" width="100%" label={t(S.signIn)} isLoading={busy} />
          </FormLayout>
        </form>
      </main>
    </div>
  );
}
