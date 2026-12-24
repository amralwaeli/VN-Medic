/* Staff screen (admins only): everything goes through the staff-admin function. */
import { useEffect, useRef, useState } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { TextInput } from '@astryxdesign/core/TextInput';
import { teamCall } from './api.js';
import { S, T } from './text.js';
import { FormError, useDate, useText } from './ui.jsx';

const REFUSED = { self: T.self, last_admin: T.lastAdmin, already_staff: T.already, bad_email: T.badEmail, bad_password: T.pwLen,
  weak_password: T.weak, not_found: T.notFound, no_login: T.noLogin, auth_error: T.failed, server: T.failed };

const ASK = {
  deactivate: [T.qDeactivate, T.nDeactivate, T.deactivate], reactivate: [T.qReactivate, T.nReactivate, T.reactivate],
  make_admin: [T.qAdmin, T.nAdmin, T.makeAdmin], make_staff: [T.qStaff, T.nStaff, T.makeStaff], reset: [T.resetPw, T.nReset, T.resetPw]
};

const badLength = pw => pw.length < 10 || pw.length > 72;

// Strong temporary passwords: 14 characters with no look-alikes (no I, L, O, i, l, o, 0, 1).
const PW = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
function generate() {
  let p = '';
  const b = new Uint8Array(1), lim = 256 - 256 % PW.length; // bytes past lim are skipped, so every character is equally likely
  while (p.length < 14 || !/[A-Z]/.test(p) || !/[a-z]/.test(p) || !/[0-9]/.test(p)) {
    if (p.length >= 14) p = '';
    crypto.getRandomValues(b);
    if (b[0] < lim) p += PW[b[0] % PW.length];
  }
  return p;
}

function PasswordField({ id, inputRef, value, onChange, ...props }) {
  const t = useText();
  return (
    <div className="staff-gen">
      <TextInput ref={inputRef} id={id} autoComplete="off" hasSpellCheck={false} maxLength={72} width="100%" value={value} onChange={onChange} {...props} />
      <Button data-gen={id} variant="secondary" label={t(S.generate)} onClick={() => onChange(generate())} />
    </div>
  );
}

export function Team({ say, fail, onNotAdmin }) {
  const t = useText(), inWords = useDate();
  const [list, setList] = useState(null); // { me, staff }
  const [msg, setMsg] = useState(null); // { pair, bad }
  const [shown, setShown] = useState(null); // { email, pw }: on screen once, until Done
  const [ask, setAsk] = useState(null); // { act, email }
  const [adding, setAdding] = useState(false);
  const shownRef = useRef(null), addRef = useRef(null), focusRow = useRef(null);

  // The message for a refused staff change, or null when it was handled here (signed out, or no longer an admin).
  function refused(e) {
    if (e?.status === 401) { fail(e); return null; }
    if (e?.error === 'not_admin') { onNotAdmin(); say(T.onlyAdmin, true); return null; }
    return REFUSED[e?.error] || (e?.status === 404 ? T.noFn : e?.status ? T.failed : T.offline);
  }
  function load(focusEmail) {
    teamCall({ action: 'list' }).then(res => { focusRow.current = focusEmail; setList(res); },
      e => { const pair = refused(e); if (pair) setMsg({ pair, bad: true }); });
  }
  useEffect(() => { load(); }, []);
  useEffect(() => {
    const row = focusRow.current && [...document.querySelectorAll('#staff-team-list [data-menu]')].find(b => b.dataset.menu === focusRow.current);
    focusRow.current = null;
    if (row && document.activeElement === document.body) row.focus();
  }, [list]);
  useEffect(() => { if (shown) shownRef.current.focus(); }, [shown]);

  // Malaysia time in words, e.g. 20 Dec 2026, 2:03 PM.
  const when = ts => { const at = new Date(Date.parse(ts) + 8 * 3600000).toISOString(); return `${inWords(at.slice(0, 10), { day: 'numeric', month: 'short', year: 'numeric' })}, ${t(window.slotLabel(at.slice(11, 16)))}`; };
  const menu = r => [
    { label: t(r.role === 'admin' ? T.makeStaff : T.makeAdmin), onClick: () => setAsk({ act: r.role === 'admin' ? 'make_staff' : 'make_admin', email: r.email }) },
    r.has_login && { label: t(T.resetPw), onClick: () => setAsk({ act: 'reset', email: r.email }) },
    r.active ? { label: t(T.deactivate), variant: 'destructive', onClick: () => setAsk({ act: 'deactivate', email: r.email }) }
      : { label: t(T.reactivate), onClick: () => setAsk({ act: 'reactivate', email: r.email }) }
  ].filter(Boolean);

  return (
    <div id="staff-team">
      <div className="staff-lead staff-lead-row">
        <p>{t(S.staffHint)}</p>
        <Button ref={addRef} id="staff-add-open" variant="primary" label={t(S.addStaff)} onClick={() => setAdding(true)} />
      </div>
      <div id="staff-team-msg" role="status">{msg && <Banner status={msg.bad ? 'error' : 'success'} title={t(msg.pair)} />}</div>

      {shown && (
        <Card id="staff-shown" ref={shownRef} variant="blue" padding={4} tabIndex={-1}>
          <p>{t(S.tempFor)} <strong className="staff-email" id="staff-shown-email">{shown.email}</strong></p>
          <p className="staff-pw" id="staff-shown-pw">{shown.pw}</p>
          <p>{t(S.tempNote)}</p>
          <Button id="staff-shown-done" size="sm" variant="secondary" label={t(S.done)} onClick={() => { setShown(null); addRef.current.focus(); }} />
        </Card>
      )}

      <div id="staff-team-list">
        {!list && !msg?.bad && <Skeleton height={96} />}
        {list && (
          <Table density="compact" className="staff-people">
            <TableHeader><TableRow isHeaderRow>
              {[S.email, S.role, S.status, T.lastIn].map(h => <TableHeaderCell key={h[0]} scope="col">{t(h)}</TableHeaderCell>)}
              <TableHeaderCell><span className="staff-sr">{t(S.slotMenu)}</span></TableHeaderCell>
            </TableRow></TableHeader>
            <TableBody>
              {list.staff.map(r => (
                <TableRow key={r.email} className="staff-member">
                  <TableCell><span className="staff-email">{r.email}</span>{r.email === list.me && <> <Badge label={t(T.you)} /></>}</TableCell>
                  <TableCell>{t(r.role === 'admin' ? T.admin : T.staffRole)}</TableCell>
                  <TableCell>{r.active ? t(T.active) : <Badge variant="neutral" label={t(T.inactive)} />}</TableCell>
                  <TableCell><span className="staff-narrow">{t(T.lastIn)}: </span>{r.last_sign_in_at ? when(r.last_sign_in_at) : t(T.never)}{!r.has_login && ' · ' + t(T.noLoginYet)}</TableCell>
                  {/* no menu on your own row: you cannot lock yourself out */}
                  <TableCell>{r.email !== list.me && <MoreMenu data-menu={r.email} size="sm" alignment="end" label={`${t(S.slotMenu)}, ${r.email}`} items={menu(r)} />}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {adding && <AddStaff refused={refused} onClose={() => setAdding(false)} onAdded={(email, pw) => {
        setAdding(false);
        load();
        setMsg({ pair: T.added });
        setShown({ email, pw }); // an existing login gets this password too (staff-admin)
      }} />}

      {ask && <TeamDialog ask={ask} refused={refused} onClose={() => setAsk(null)} onDone={(pw, notFound) => {
        setAsk(null);
        setMsg(notFound ? { pair: T.notFound, bad: true } : { pair: T.saved });
        load(notFound ? null : ask.email);
        if (pw) setShown({ email: ask.email, pw });
      }} />}
    </div>
  );
}

function AddStaff({ refused, onClose, onAdded }) {
  const t = useText();
  const [email, setEmail] = useState(''), [pw, setPw] = useState(''), [role, setRole] = useState('staff');
  const [error, setError] = useState(null), [busy, setBusy] = useState(false);
  const emailRef = useRef(null), pwRef = useRef(null);

  async function submit(e) {
    e.preventDefault();
    const who = email.trim().toLowerCase();
    setError(null);
    if (!who || !emailRef.current.checkValidity()) { setError(T.badEmail); emailRef.current.focus(); return; }
    if (badLength(pw)) { setError(T.pwLen); pwRef.current.focus(); return; }
    if (busy) return;
    setBusy(true);
    try {
      await teamCall({ action: 'add', email: who, password: pw, role });
      onAdded(who, pw);
    } catch (err) {
      const pair = refused(err);
      if (!pair) return onClose();
      setError(pair);
      setBusy(false);
    }
  }

  return (
    <Dialog id="staff-add-dlg" isOpen purpose="form" width={480} maxHeight="calc(100dvh - 2rem)" padding={6} onOpenChange={onClose}>
      <form id="staff-add" noValidate onSubmit={submit}>
        <FormLayout>
          <DialogHeader title={t(S.addStaff)} />
          <TextInput ref={emailRef} id="staff-add-email" type="email" hasAutoFocus autoComplete="off" width="100%" label={t(S.email)} value={email} onChange={setEmail} />
          <PasswordField id="staff-add-pass" inputRef={pwRef} label={t(S.tempPw)} description={t(S.tempPwHint)} value={pw} onChange={setPw} />
          <RadioList label={t(S.role)} htmlName="staff-add-role" value={role} onChange={setRole}>
            <RadioListItem value="staff" label={t(T.staffRole)} description={t(S.staffRoleHint)} />
            <RadioListItem value="admin" label={t(T.admin)} description={t(S.adminRoleHint)} />
          </RadioList>
          <FormError id="staff-add-error" pair={error} />
          <div className="staff-dlg-acts">
            <Button type="submit" variant="primary" label={t(S.addStaff)} isLoading={busy} />
            <Button id="staff-add-close" variant="secondary" label={t(S.close)} onClick={onClose} />
          </div>
        </FormLayout>
      </form>
    </Dialog>
  );
}

/* One dialog confirms each row action; Reset password also asks for the new password. */
function TeamDialog({ ask: { act, email }, refused, onClose, onDone }) {
  const t = useText();
  const [pw, setPw] = useState(''), [error, setError] = useState(null), [busy, setBusy] = useState(false);
  const pwRef = useRef(null);
  const reset = act === 'reset';

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    if (reset && badLength(pw)) { setError(T.pwLen); pwRef.current.focus(); return; }
    setBusy(true);
    try {
      await teamCall({ email, ...(reset ? { action: 'reset_password', password: pw }
        : act === 'make_admin' || act === 'make_staff' ? { action: 'set_role', role: act === 'make_admin' ? 'admin' : 'staff' } : { action: act }) });
      onDone(reset && pw);
    } catch (err) {
      const pair = refused(err);
      if (!pair) return onClose();
      if (err?.error === 'not_found') return onDone(null, true);
      setError(pair);
      setBusy(false);
    }
  }

  return (
    <Dialog id="team-dlg" isOpen purpose="form" width={480} maxHeight="calc(100dvh - 2rem)" padding={6} onOpenChange={onClose}>
      <form id="team-dlg-form" noValidate onSubmit={submit}>
        <FormLayout>
          <DialogHeader id="team-dlg-title" title={t(ASK[act][0])} />
          <p><strong className="staff-email" id="team-dlg-who">{email}</strong></p>
          <Text as="p" type="body" color="secondary" id="team-dlg-note">{t(ASK[act][1])}</Text>
          {reset && <PasswordField id="team-dlg-pass" inputRef={pwRef} hasAutoFocus label={t(S.newTempPw)} value={pw} onChange={setPw} />}
          <FormError id="team-dlg-error" pair={error} />
          <div className="staff-dlg-acts">
            <Button id="team-dlg-ok" type="submit" variant={act === 'deactivate' ? 'destructive' : 'primary'} label={t(ASK[act][2])} isLoading={busy} data-autofocus={!reset || undefined} />
            <Button id="team-dlg-close" variant="secondary" label={t(S.close)} onClick={onClose} />
          </div>
        </FormLayout>
      </form>
    </Dialog>
  );
}
