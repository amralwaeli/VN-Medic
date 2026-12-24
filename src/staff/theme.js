/* The clinic's colours for Astryx: logo blue for actions, red only for the unseen number, cancelling and errors.
   Same values as the tokens at the top of assets/css/site.css. Light only, like the rest of the site. */
import { defineTheme } from '@astryxdesign/core/theme';

const blue = '#1F5FAE', deep = '#184A8A', ink = '#0E2A47', muted = '#4A5A6D', red = '#C8202F', tint = '#EAF1FA', line = '#DFE4EA', white = '#FFFFFF';

export const theme = defineTheme({
  name: 'vn-medic',
  typography: {
    scale: { base: 14, ratio: 1.2 },
    body: { family: 'Figtree', fallbacks: 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif' },
    heading: { family: 'Figtree', fallbacks: 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif', weight: 600 }
  },
  tokens: {
    '--color-accent': blue, '--color-on-accent': white, '--color-accent-muted': tint, '--color-text-accent': deep, '--color-icon-accent': blue,
    '--color-text-primary': ink, '--color-text-secondary': muted, '--color-icon-primary': ink, '--color-icon-secondary': muted,
    '--color-background-body': white, '--color-background-surface': white, '--color-background-card': white, '--color-background-popover': white,
    '--color-background-muted': '#F7F8FA', '--color-neutral': tint,
    '--color-border': line, '--color-border-emphasized': '#B9CBE2', '--color-border-control': '#7B8794',
    '--color-error': red, '--color-on-error': white, '--color-error-muted': '#FBEDEE', '--color-text-red': red,
    '--color-success': '#0E7A6B', '--color-on-success': white, '--color-success-muted': '#E3F3F0', '--color-text-green': '#0B5C51',
    '--color-info': blue, '--color-on-info': white, '--color-info-muted': tint, '--color-text-blue': deep,
    '--color-overlay': 'rgba(14, 42, 71, .45)', '--color-overlay-hover': 'rgba(31, 95, 174, .07)', '--color-overlay-pressed': 'rgba(31, 95, 174, .14)',
    '--color-skeleton': line, '--color-track': line,
    '--radius-inner': '8px', '--radius-element': '8px', '--radius-container': '12px', '--radius-page': '16px',
    '--size-element-sm': '32px', '--size-element-md': '36px', '--size-element-lg': '44px'
  },
  components: {
    card: { base: { borderRadius: '16px' } },
    dialog: { base: { borderRadius: '16px' } },
    button: { base: { fontWeight: '600' }, 'variant:secondary': { backgroundColor: white, borderWidth: '1px', borderStyle: 'solid', borderColor: '#B9CBE2', color: deep } }
  },
  // A finger needs 44 px; a mouse does not.
  adaptations: { rules: [{ width: { below: 'md' } }, { pointer: 'coarse' }].map(when => ({ when, value: {
    typography: { scale: { base: 16, ratio: 1.17 } },
    tokens: { '--size-element-sm': '44px', '--size-element-md': '44px', '--size-element-lg': '48px' }
  } })) }
});
