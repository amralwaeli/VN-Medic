/* What a booking looks like: its "New" mark, its answers, and the details panel that Schedule and Bookings share. */
import { useEffect, useRef, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { BottomSheet } from '@astryxdesign/core/BottomSheet';
import { Button } from '@astryxdesign/core/Button';
import { Drawer } from '@astryxdesign/core/Drawer';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Link } from '@astryxdesign/core/Link';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { FORM, S, T } from './text.js';
import { docName, useDate, useText } from './ui.jsx';

export const NewTag = () => <Badge className="staff-new-tag" variant="info" label={useText()(T.newTag)} />;
export const Phone = ({ r }) => <Link href={'tel:' + r.phone.replace(/[^\d+]/g, '')} className="num">{r.phone}</Link>;

// The patient's answers in words. '' for what they were not asked, and for bookings staff typed in.
export function useAnswers() {
  const t = useText(), say = v => Object.hasOwn(FORM, v) ? t(FORM[v]) : v;
  return r => ({ status: r.patient_status ? say(r.patient_status) : '', payment: r.payment ? say(r.payment) : '',
    type: [r.appt_type, r.scan].filter(Boolean).map(say).join(' · ') });
}

export function DetailsPanel({ booking: c, isNew, wide, onClose, act, children }) {
  const t = useText(), date = useDate(), answers = useAnswers();
  const [copied, setCopied] = useState(false);
  const last = useRef(null); // keeps the text on screen while the panel slides out
  if (c) last.current = c;
  useEffect(() => setCopied(false), [c]);
  const shown = last.current;
  const body = shown && (() => {
    const { r, slot, doctor } = shown, a = answers(r);
    const rows = [[S.date, date(shown.date)], [S.time, t(window.slotLabel(slot))], [S.doctor, docName(doctor)], [S.visitType, a.type],
      [S.patientStatus, a.status], [S.payment, a.payment], [S.notes, r.type_detail && <q>{r.type_detail}</q>]];
    return (
      <div id="staff-details" className="staff-details">
        <header>
          <Heading level={2} tabIndex={-1} data-autofocus="true"><span className="staff-name">{r.name}</span>{isNew(r) && <> <NewTag /></>}</Heading>
          <IconButton id="staff-details-close" label={t(S.close)} icon={<Icon icon="close" />} variant="ghost" onClick={onClose} />
        </header>
        <p className="staff-details-phone"><Phone r={r} /></p>
        <MetadataList label={{ position: 'start', width: 128 }}>
          {rows.filter(x => x[1]).map(([label, value]) => <MetadataListItem key={label[0]} label={t(label)}>{value}</MetadataListItem>)}
          <MetadataListItem label={t(S.reference)}>
            <span className="staff-ref"><span className="num">{r.ref}</span>
              <IconButton id="staff-copy" size="sm" variant="ghost" icon={<Icon icon={copied ? 'check' : 'copy'} size="sm" />} label={t(S.copyRef)}
                onClick={() => navigator.clipboard?.writeText(r.ref).then(() => setCopied(true), () => { /* not allowed: the reference is on screen to read out */ })} />
              <span role="status">{copied && t(T.copied)}</span></span>
          </MetadataListItem>
        </MetadataList>
        <footer>
          <Button data-act="move" variant="secondary" label={t(T.move)} onClick={() => act({ ...shown, act: 'move' })} />
          <Button data-act="cancel" variant="ghost" label={t(T.cancel)} onClick={() => act({ ...shown, act: 'cancel' })} />
        </footer>
        {children}
      </div>
    );
  })();
  const props = { isOpen: !!c, onOpenChange: onClose, label: shown ? shown.r.name : t(S.bookings) };
  return wide ? <Drawer {...props} width={400} padding={6}>{body}</Drawer> : <BottomSheet {...props} padding={5}>{body}</BottomSheet>;
}
