/* Add / move / cancel, in one dialog. Mounted only while open, so its fields always start fresh. */
import { useRef, useState } from 'react';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { TextInput } from '@astryxdesign/core/TextInput';
import { DateInput } from '@astryxdesign/core/DateInput';
import { Selector } from '@astryxdesign/core/Selector';
import { Button } from '@astryxdesign/core/Button';
import { api } from './api.js';
import { S, T } from './text.js';
import { docName, FormError, useDate, useText } from './ui.jsx';

export function BookingDialog({ ask: c, onClose, onDone }) {
  const t = useText(), inWords = useDate();
  const [name, setName] = useState(''), [phone, setPhone] = useState('');
  const [date, setDate] = useState(c.date), [time, setTime] = useState(c.slot), [doctor, setDoctor] = useState(c.doctor);
  const [badDate, setBadDate] = useState(null); // typed text that is no date: the field says so, and nothing is saved for the old date
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const nameRef = useRef(null), phoneRef = useRef(null), dateRef = useRef(null);
  const missing = v => error === T.required && !v ? { type: 'error' } : undefined;

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    let p;
    if (c.act === 'add') {
      const n = name.trim(), ph = phone.trim();
      if (!n || !ph) { setError(T.required); (n ? phoneRef : nameRef).current.focus(); return; }
      p = api('POST', 'bookings', { slot_date: c.date, slot_time: c.slot, doctor: c.doctor, kind: 'patient', name: n, phone: ph });
    } else if (c.act === 'move') {
      if (!date) { setError(T.required); dateRef.current.focus(); return; }
      if (badDate) { dateRef.current.focus(); return; }
      p = api('PATCH', 'bookings?id=eq.' + c.r.id, { slot_date: date, slot_time: time, doctor });
    } else {
      p = api('PATCH', 'bookings?id=eq.' + c.r.id, { state: 'cancelled' });
    }
    setBusy(true);
    try {
      const rows = await p;
      onDone(rows?.length ? null : T.gone); // no rows: someone else changed it first
    } catch (err) {
      if (err?.code !== '23505') return onDone(err);
      setError(T.taken); // the unique index refused a double booking
      setBusy(false);
    }
  }

  // A disabled line where the 2-3 PM break is, so nobody wonders why it is missing.
  const times = window.SLOTS.flatMap(slot => [
    ...(slot === '15:00' ? [{ value: 'rest', label: `${t(T.restTime)}: ${t(T.rest)}`, disabled: true }] : []),
    { value: slot, label: t(window.slotLabel(slot)) }
  ]);

  return (
    <Dialog id="staff-dlg" isOpen purpose="form" width={480} maxHeight="calc(100dvh - 2rem)" padding={6} onOpenChange={onClose}>
      <form id="staff-dlg-form" noValidate onSubmit={submit}>
        <FormLayout>
          <DialogHeader id="staff-dlg-title" title={t(T[c.act + 'Title'])} />
          <p id="staff-dlg-who">{[inWords(c.date), t(window.slotLabel(c.slot)), docName(c.doctor), ...(c.r ? [c.r.name, c.r.phone] : [])].join(' · ')}</p>
          {c.act === 'add' && <TextInput ref={nameRef} id="staff-dlg-name" autoComplete="off" hasAutoFocus width="100%" label={t(S.patientName)} value={name} onChange={setName} status={missing(name.trim())} />}
          {c.act === 'add' && <TextInput ref={phoneRef} id="staff-dlg-phone" type="tel" autoComplete="off" width="100%" label={t(S.phone)} value={phone} onChange={setPhone} status={missing(phone.trim())} />}
          {c.act === 'move' && <DateInput ref={dateRef} id="staff-dlg-date" data-autofocus="true" format="date_weekday" weekStartsOn={1} width="100%" label={t(S.newDate)} value={date || undefined} onChange={d => setDate(d || '')} onEntryErrorChange={setBadDate} status={missing(date)} />}
          {c.act === 'move' && <Selector id="staff-dlg-time" width="100%" label={t(S.newTime)} options={times} value={time} onChange={setTime} />}
          {c.act === 'move' && <Selector id="staff-dlg-doctor" width="100%" label={t(S.doctor)} value={doctor} onChange={setDoctor}
            options={[{ value: 'vinothan', label: 'Dr. Vinothan Krishnamoorthy' }, { value: 'neesshalini', label: 'Dr. Neesshalini Bala Raj' }]} />}
          <FormError id="staff-dlg-error" pair={error} />
          <div className="staff-dlg-acts">
            <Button id="staff-dlg-ok" type="submit" variant={c.act === 'cancel' ? 'destructive' : 'primary'} label={t(c.act === 'cancel' ? T.yesCancel : T.save)} isLoading={busy} data-autofocus={c.act === 'cancel' || undefined} />
            <Button id="staff-dlg-close" variant="secondary" label={t(S.close)} onClick={onClose} />
          </div>
        </FormLayout>
      </form>
    </Dialog>
  );
}
