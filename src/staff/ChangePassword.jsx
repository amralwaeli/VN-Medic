import { useRef, useState } from 'react';
import { Heading } from '@astryxdesign/core/Heading';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { updateMe } from './api.js';
import { S, T } from './text.js';
import { FormError, useText } from './ui.jsx';

export function ChangePassword({ fail }) {
  const t = useText();
  const [a, setA] = useState(''), [b, setB] = useState('');
  const [error, setError] = useState(null), [done, setDone] = useState(false);
  const refA = useRef(null), refB = useRef(null);

  function submit(e) {
    e.preventDefault();
    setError(null);
    setDone(false);
    if (a.length < 10 || a.length > 72) { setError(T.pwLen); refA.current.focus(); return; }
    if (a !== b) { setError(T.mismatch); refB.current.focus(); return; }
    updateMe({ password: a }).then(() => { setA(''); setB(''); setDone(true); }, x => {
      if (x?.status === 401) return fail(x);
      setError(x?.error_code === 'same_password' ? T.samePw : x?.error_code === 'weak_password' ? T.weak : x?.status ? T.failed : T.offline);
    });
  }

  return (
    <form id="staff-pw" noValidate onSubmit={submit}>
      <FormLayout>
        <Heading level={2}>{t(S.changePw)}</Heading>
        <TextInput ref={refA} id="staff-pw-1" type="password" autoComplete="new-password" maxLength={72} width="100%" label={t(S.newPw)} description={t(S.pwHint)} value={a} onChange={setA} />
        <TextInput ref={refB} id="staff-pw-2" type="password" autoComplete="new-password" maxLength={72} width="100%" label={t(S.again)} value={b} onChange={setB} />
        <FormError id="staff-pw-error" pair={error} />
        <div id="staff-pw-msg" role="status">{done && <Banner status="success" title={t(T.pwChanged)} />}</div>
        <Button type="submit" variant="primary" label={t(S.changeBtn)} />
      </FormLayout>
    </form>
  );
}
