/* Small pieces shared by the staff page: the chosen language, dates in words, form errors, and one-line helpers. */
import { useSyncExternalStore } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { S } from './text.js';

// The language lives on <html lang>; staff.html sets it before the first paint, from the site's own saved choice.
const subscribe = f => { document.addEventListener('langchange', f); return () => document.removeEventListener('langchange', f); };
export const useLang = () => useSyncExternalStore(subscribe, () => document.documentElement.lang);
export function setLang(lang) {
  document.documentElement.lang = lang;
  try { localStorage.setItem('vnLang', lang); } catch { /* private window: the choice lasts for this page only */ }
  document.dispatchEvent(new Event('langchange'));
}
export function useText() {
  const i = useLang() === 'ms' ? 1 : 0;
  return pair => pair[i];
}

// '2026-12-25' as people write it: "Friday, 25 December 2026" / "Jumaat, 25 Disember 2026".
const FULL = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
export function useDate() {
  const locale = useLang() === 'ms' ? 'ms-MY' : 'en-GB';
  return (iso, style = FULL) => new Intl.DateTimeFormat(locale, { ...style, timeZone: 'UTC' }).format(new Date(iso + 'T00:00:00Z'));
}
export const addDays = (iso, n) => new Date(Date.parse(iso) + n * 86400000).toISOString().slice(0, 10);

export const LangSwitch = () => {
  const lang = useLang(), t = useText();
  return (
    <div className="staff-lang" role="group" aria-label={t(S.language)}>
      {[['ms', 'BM', 'Bahasa Melayu'], ['en', 'EN', 'English']].map(([id, short, name]) =>
        <button key={id} type="button" lang={id} data-set-lang={id} aria-label={name} aria-pressed={lang === id} onClick={() => setLang(id)}>{short}</button>)}
    </div>
  );
};

// The menu's own icons (Astryx has no others for these places).
const icon = d => props => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" width="1.25em" height="1.25em" {...props}><path d={d} /></svg>;
const SHEET = 'M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 10h16M8 3v4M16 3v4';
export const ICONS = {
  day: icon(SHEET + 'M8 14h3M8 17h6'), closed: icon(SHEET + 'M10 13l4 4M14 13l-4 4'), list: icon('M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01'),
  team: icon('M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18.5 14.2a6.5 6.5 0 0 1 3 5.8'),
  account: icon('M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5a7.5 7.5 0 0 1 15 0')
};

export const DOCS = [['vinothan', 'Dr. Vinothan'], ['neesshalini', 'Dr. Neesshalini']];
export const docName = id => DOCS.find(d => d[0] === id)[1];
export const today = () => window.malaysiaNow().slice(0, 10);
export const hhmm = r => r.slot_time.slice(0, 5);

export const FormError = ({ id, pair }) => {
  const t = useText();
  return <div id={id} role="alert">{pair && <Banner status="error" title={t(pair)} />}</div>;
};

// Astryx has no Malay catalog: its own built-in words, for the components used here.
export const MS = {
  '@astryx.banner.dismiss': 'Tutup', '@astryx.banner.dismissTitled': '{dismiss}: {title}',
  '@astryx.button.loading': 'Memuatkan', '@astryx.spinner.loading': 'Memuatkan',
  '@astryx.calendar.daySelected': '{date}, dipilih', '@astryx.calendar.nextMonth': 'Bulan seterusnya', '@astryx.calendar.previousMonth': 'Bulan sebelumnya',
  '@astryx.dateInput.clear': 'Kosongkan {label}', '@astryx.dateInput.closeCalendar': 'Tutup kalendar', '@astryx.dateInput.dialogLabel': 'Pilih tarikh',
  '@astryx.dateInput.openCalendar': 'Buka kalendar', '@astryx.dateInput.placeholder': 'Pilih tarikh', '@astryx.dateInput.toggleCalendarClose': 'Tutup kalendar',
  '@astryx.dateInput.formatHint': 'cth. {example}', '@astryx.dateInput.invalidDate': 'Tarikh tidak sah', '@astryx.dateInput.nonexistentDate': 'Masukkan tarikh yang betul',
  '@astryx.dateInput.outOfRangeDate': 'Masukkan tarikh yang dibenarkan',
  '@astryx.field.errorFallback': 'Nilai tidak sah', '@astryx.field.required': 'Wajib', '@astryx.field.optional': 'Pilihan',
  '@astryx.inputClearButton.tooltip': 'Kosongkan', '@astryx.textInput.clearLabel': 'Kosongkan {label}',
  '@astryx.popover.close': 'Tutup', '@astryx.selector.empty': 'Tiada pilihan', '@astryx.selector.placeholder': 'Pilih…',
  '@astryx.table.label': 'Jadual', '@astryx.table.noData': 'Tiada data', '@astryx.appShell.skipToContent': 'Terus ke kandungan',
  '@astryx.dialog.close': 'Tutup', '@astryx.moreMenu.label': 'Pilihan lain', '@astryx.dropdownMenu.label': 'Menu', '@astryx.dropdownMenu.back': 'Kembali'
};
