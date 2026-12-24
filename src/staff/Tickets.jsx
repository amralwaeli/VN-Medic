/* Bookings: every patient booking by date, soonest first. The search also covers the last 30 days. */
import { useRef, useState } from 'react';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Selector } from '@astryxdesign/core/Selector';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { TextInput } from '@astryxdesign/core/TextInput';
import { ToggleButton } from '@astryxdesign/core/ToggleButton';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import { S, T } from './text.js';
import { DOCS, docName, hhmm, today, useDate, useText } from './ui.jsx';
import { NewTag, Phone, useAnswers } from './booking.jsx';

const norm = v => String(v || '').toLowerCase().replace(/[\s()+-]/g, '');

export function Tickets({ rows: latest, frozen, fresh, open }) {
  const t = useText(), inWords = useDate(), answers = useAnswers();
  const asTable = useMediaQuery('(min-width: 1080px)');
  const [query, setQuery] = useState(''), [doctor, setDoctor] = useState('all'), [onlyNew, setOnlyNew] = useState(false);
  // A refresh never redraws the list under an open panel or dialog.
  const drawn = useRef(latest);
  if (!frozen) drawn.current = latest;
  const q = norm(query), from = today(), all = drawn.current;
  const matches = (all || []).filter(r => q ? [r.ref, r.name, r.phone].some(v => norm(v).includes(q)) : r.slot_date >= from);
  const rows = matches.filter(r => (doctor === 'all' || r.doctor === doctor) && (!onlyNew || fresh[r.id]));
  const dates = [...new Set(rows.map(r => r.slot_date))];
  const time = r => t(window.slotLabel(hhmm(r)));
  const openRow = r => open({ key: hhmm(r) + r.doctor, slot: hhmm(r), doctor: r.doctor, date: r.slot_date, r, ticket: true });
  const button = (r, children) => <button type="button" className="staff-row" data-open={r.id} data-key={r.id} aria-haspopup="dialog" onClick={() => openRow(r)}>{children}</button>;

  return (
    <>
      <form id="staff-find" role="search" noValidate onSubmit={e => e.preventDefault()}>
        <TextInput id="staff-q" type="search" startIcon="search" hasClear autoComplete="off" hasSpellCheck={false} width="100%" label={t(S.find)} description={t(S.findHint)} value={query} onChange={setQuery} />
        <div className="staff-filters">
          <Selector id="staff-by-doctor" label={t(S.doctor)} isLabelHidden width="100%" value={doctor} onChange={setDoctor}
            options={[{ value: 'all', label: t(S.allDoctors) }, ...DOCS.map(([value, label]) => ({ value, label }))]} />
          <ToggleButton id="staff-by-new" label={t(T.newTag)} isPressed={onlyNew} onPressedChange={setOnlyNew} />
        </div>
      </form>
      <div id="staff-count" role="status">
        {!all ? null : rows.length ? rows.length + t(q ? T.found : T.upcoming)
          : <EmptyState title={matches.length ? t(T.noFilter) : q ? `${t(T.noMatch)} “${query.trim()}”.` : t(T.noUpcoming)} />}
      </div>
      <div id="staff-tickets">
        {!all && Array.from({ length: 6 }, (_, i) => <Skeleton key={i} index={i} height={40} />)}
        {dates.length > 0 && (asTable ? (
          <Table density="compact" hasHover textOverflow="truncate" className="staff-table">
            <TableHeader><TableRow isHeaderRow>
              {[S.time, S.patient, S.phone, S.visitType, S.doctor, S.payment, S.reference].map(h => <TableHeaderCell key={h[0]} scope="col">{t(h)}</TableHeaderCell>)}
            </TableRow></TableHeader>
            {dates.map(date => (
              <TableBody key={date}>
                <TableRow><TableHeaderCell colSpan={7} scope="rowgroup" className="staff-ticket-day">{inWords(date)}</TableHeaderCell></TableRow>
                {rows.filter(r => r.slot_date === date).map(r => {
                  const a = answers(r);
                  return (
                    // A click anywhere on the row opens the panel; the name is the button for keyboards and screen readers.
                    <TableRow key={r.id} className="staff-ticket" onClick={e => { if (!e.target.closest('a, button')) { e.currentTarget.querySelector('.staff-row').focus(); openRow(r); } }}>
                      <TableCell>{time(r)}</TableCell>
                      <TableCell><div className="staff-patient">{button(r, <span className="staff-name">{r.name}</span>)}{fresh[r.id] && <NewTag />}</div></TableCell>
                      <TableCell><Phone r={r} /></TableCell><TableCell>{a.type}</TableCell><TableCell>{docName(r.doctor)}</TableCell><TableCell>{a.payment}</TableCell>
                      <TableCell className="staff-ref-cell">{r.ref}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            ))}
          </Table>
        ) : dates.map(date => (
          <section key={date}>
            <h2 className="staff-ticket-day">{inWords(date)}</h2>
            <ul>
              {rows.filter(r => r.slot_date === date).map(r => (
                <li key={r.id} className="staff-ticket">{button(r, <>
                  <span className="staff-row-time">{time(r)}</span>
                  <span className="staff-row-top"><span className="staff-name">{r.name}</span>{fresh[r.id] && <> <NewTag /></>}</span>
                  <span className="staff-row-sub">{[docName(r.doctor), answers(r).type].filter(Boolean).join(' · ')}</span>
                </>)}</li>
              ))}
            </ul>
          </section>
        )))}
      </div>
    </>
  );
}
