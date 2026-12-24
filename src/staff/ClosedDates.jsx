import { useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { DateInput } from '@astryxdesign/core/DateInput';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { List, ListItem } from '@astryxdesign/core/List';
import { api } from './api.js';
import { S, T } from './text.js';
import { today, useDate, useText } from './ui.jsx';

export function ClosedDates({ days, load, say, fail }) {
  const t = useText(), inWords = useDate();
  const [day, setDay] = useState('');
  const [badDay, setBadDay] = useState(null); // typed text that is no date
  const field = useRef(null);
  // The next one first; dates already gone come last, the latest of them first.
  const ordered = days && [...days.filter(d => d >= today()), ...days.filter(d => d < today()).reverse()];

  const remove = d => api('DELETE', 'closed_dates?day=eq.' + d).then(() => { say(T.saved); load(); }, fail);
  function add(e) {
    e.preventDefault();
    if (!day || badDay) { field.current.focus(); return; }
    api('POST', 'closed_dates', { day }).catch(err => {
      if (err?.code !== '23505') throw err; // already closed is fine
    }).then(() => { setDay(''); say(T.saved); load(); }, fail);
  }

  return (
    <>
      <p className="staff-lead">{t(S.closedHint)}</p>
      <form id="staff-closed-add" noValidate onSubmit={add}>
        <DateInput ref={field} id="staff-closed-day" label={t(S.dateToClose)} format="date_weekday" weekStartsOn={1} width="100%" value={day || undefined} onChange={d => setDay(d || '')} onEntryErrorChange={setBadDay} />
        <Button type="submit" variant="primary" label={t(S.addClosed)} />
      </form>
      <div id="staff-closed-list">
        {ordered && !ordered.length && <EmptyState title={t(T.noClosed)} />}
        {ordered?.length > 0 && (
          <List hasDividers edge="flush">
            {ordered.map(d => <ListItem key={d} data-past={d < today() || undefined} label={inWords(d)}
              endContent={<Button size="sm" variant="ghost" data-day={d} label={`${t(T.remove)}, ${inWords(d)}`} onClick={() => remove(d)}>{t(T.remove)}</Button>} />)}
          </List>
        )}
      </div>
    </>
  );
}
