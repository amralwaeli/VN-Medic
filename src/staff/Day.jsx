/* Schedule: one day as a calendar. Rows are half hours, one lane per doctor (on phones, the chosen doctor only). */
import { useEffect, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { DateInput } from '@astryxdesign/core/DateInput';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { S, T } from './text.js';
import { addDays, DOCS, hhmm, useDate, useText } from './ui.jsx';
import { NewTag, useAnswers } from './booking.jsx';

const OPENS = 9 * 60, CLOSES = 22 * 60;

export function Day({ date, setDate, rows, tickets, closed, wide, act, open, isNew }) {
  const t = useText(), inWords = useDate(), answers = useAnswers();
  const [lane, setLane] = useState(DOCS[0][0]);
  const [, tick] = useState(0);
  const nowRef = useRef(null), scroller = useRef(null);
  const now = window.malaysiaNow(), today = now.slice(0, 10), isToday = date === today, isPast = date < today;
  const minutes = now.slice(11, 13) * 60 + +now.slice(14, 16);
  const cells = Object.fromEntries((rows || []).map(r => [hhmm(r) + r.doctor, r]));
  const lanes = wide ? DOCS : DOCS.filter(d => d[0] === lane);

  useEffect(() => { const timer = setInterval(() => tick(n => n + 1), 30000); return () => clearInterval(timer); }, []);
  useEffect(() => {
    if (!rows) return;
    if (nowRef.current) nowRef.current.scrollIntoView({ block: 'center' }); else scroller.current.scrollTop = 0;
  }, [date, !rows]);

  const monday = addDays(date, -((new Date(date).getUTCDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const counted = window.malaysiaNow(-30).slice(0, 10); // older days are not loaded, so they show no number
  const countOf = d => tickets && d >= counted ? tickets.filter(r => r.slot_date === d).length : null;

  function summary() {
    const booked = rows.filter(r => r.kind === 'patient'), fresh = booked.filter(isNew).length;
    const next = isToday && booked.find(r => hhmm(r) > now.slice(11));
    const free = isPast ? 0 : window.SLOTS.filter(s => !window.slotPassed(date, s, now)).flatMap(s => DOCS.filter(d => !cells[s + d[0]])).length;
    return [closed.includes(date) && t(T.closedDay), booked.length + t(T.booked), !isPast && free + t(T.freeCount), fresh > 0 && fresh + t(T.freshCount),
      next && `${t(T.nextUp)}: ${next.name}, ${t(window.slotLabel(hhmm(next)))}`].filter(Boolean);
  }

  function cell(slot, id, doctor) {
    if (!rows) return <Skeleton width="60%" height={16} />;
    const key = slot + id, r = cells[key], c = { key, slot, doctor: id, date, r }, context = `${t(window.slotLabel(slot))}, ${doctor}`;
    if (!r) return (
      <>
        <button type="button" className="staff-add" data-act="add" data-key={key} aria-label={`${t(T.add)}, ${context}`} onClick={() => act({ ...c, act: 'add' })}><span>+ {t(T.add)}</span></button>
        <MoreMenu data-menu={key} size="sm" alignment="end" label={`${t(S.slotMenu)}, ${context}`} items={[{ label: t(T.block), onClick: () => act({ ...c, act: 'block' }) }]} />
      </>
    );
    if (r.kind === 'block') return (
      <div className="staff-blocked">{t(T.blocked)}
        <Button size="sm" variant="ghost" data-act="unblock" data-key={key} label={`${t(T.unblock)}, ${context}`} onClick={() => act({ ...c, act: 'unblock' })}>{t(T.unblock)}</Button>
      </div>
    );
    return (
      <button type="button" className="staff-appt" data-open={r.id} data-key={key} aria-haspopup="dialog" onClick={() => open(c)}>
        <span className="staff-appt-top"><span className="staff-name">{r.name}</span>{isNew(r) && <> <NewTag /></>}</span>
        <span className="staff-appt-sub">{[answers(r).type, r.phone].filter(Boolean).join(' · ')}</span>
      </button>
    );
  }

  return (
    <div className="staff-day" data-date={date}>
      <div className="staff-datebar">
        <h2 id="staff-day-words" aria-live="polite">{inWords(date)}</h2>
        <div className="staff-datenav">
          <IconButton id="staff-prev" variant="secondary" icon={<Icon icon="chevronLeft" />} label={t(S.prevDay)} onClick={() => setDate(addDays(date, -1))} />
          <Button id="staff-today" variant="secondary" label={t(S.today)} onClick={() => setDate(today)} />
          <IconButton id="staff-next" variant="secondary" icon={<Icon icon="chevronRight" />} label={t(S.nextDay)} onClick={() => setDate(addDays(date, 1))} />
          <DateInput id="staff-date" label={t(S.date)} isLabelHidden value={date} onChange={d => d && setDate(d)} format="date" weekStartsOn={1} width="100%" />
        </div>
      </div>

      <div className="staff-week" role="group" aria-label={t(S.pickDay)}>
        {week.map(d => {
          const n = countOf(d), shut = closed.includes(d), unit = t(n === 1 ? T.oneBooking : T.bookingCount);
          return (
            <button key={d} type="button" data-date={d} data-today={d === today || undefined} aria-current={d === date ? 'date' : undefined}
              aria-label={[inWords(d), n !== null && n + unit, shut && t(T.closed)].filter(Boolean).join(', ')} onClick={() => setDate(d)}>
              <span>{inWords(d, { weekday: 'short' })}</span><b>{+d.slice(8)}</b><span className="staff-week-n">{shut && !n ? t(T.closed) : n !== null && <>{n}<span>{unit}</span></>}</span>
            </button>
          );
        })}
      </div>

      <p id="staff-summary">{rows ? summary().map(s => <span key={s}>{s}</span>) : <Skeleton width={260} height={16} />}</p>

      {!wide && (
        <SegmentedControl className="staff-lane" label={t(S.doctor)} layout="fill" value={lane} onChange={setLane}>
          {DOCS.map(([id, name]) => <SegmentedControlItem key={id} value={id} label={name} />)}
        </SegmentedControl>
      )}

      <div className="staff-scroll" ref={scroller}>
        <div className="staff-cal">
          <table>
            <caption className="staff-sr">{t(S.gridCaption)}</caption>
            <colgroup><col /><col span={lanes.length} /></colgroup>
            <thead><tr><th scope="col"><span className="staff-sr">{t(S.time)}</span></th>{lanes.map(([id, name]) => <th key={id} scope="col">{name}</th>)}</tr></thead>
            <tbody id="staff-slots">
              {window.SLOTS.flatMap(slot => {
                const [clock, ...period] = t(window.slotLabel(slot)).split(' ');
                const since = isToday ? minutes - slot.slice(0, 2) * 60 - slot.slice(3) : -1, current = since >= 0 && since < 30; // under way is not past
                return [
                  // The 2-3 PM break: book_slot and the real_slot check refuse it anyway.
                  slot === '15:00' && (
                    <tr key="rest" className="staff-rest" data-past={isPast || (isToday && minutes >= 15 * 60) || undefined}>
                      <th scope="row">{t(T.restTime)}</th><td colSpan={lanes.length}>{t(T.rest)}</td>
                    </tr>
                  ),
                  <tr key={slot} data-now={current || undefined} data-past={isPast || (!current && window.slotPassed(date, slot, now)) || undefined} data-half={slot.endsWith('30') || undefined}>
                    <th scope="row">{clock} <span className="staff-period">{period.join(' ')}</span></th>
                    {lanes.map(([id, name]) => <td key={id} data-doctor={id} data-state={cells[slot + id]?.kind}><div className="staff-slot">{cell(slot, id, name)}</div></td>)}
                  </tr>
                ];
              })}
            </tbody>
          </table>
          {isToday && minutes >= OPENS && minutes < CLOSES && (
            <div id="staff-now" ref={nowRef} aria-hidden="true" style={{ '--at': (minutes - OPENS) / 30 }}><span>{t(window.slotLabel(now.slice(11))).split(' ')[0]}</span></div>
          )}
        </div>
      </div>
    </div>
  );
}
