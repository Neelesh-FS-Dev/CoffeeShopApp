/* Central design tokens for the Coffee Shop app. Import `theme` everywhere so
 * colors/spacing/typography stay consistent across screens. */

export const colors = {
  // Coffee-inspired palette
  primary: '#6F4E37', // coffee brown
  primaryDark: '#4B3621',
  primaryLight: '#A47551',
  accent: '#C8A165', // latte gold
  cream: '#F5EFE6',
  background: '#FBF7F2',
  surface: '#FFFFFF',
  card: '#FFFFFF',

  text: '#2B2118',
  textSecondary: '#6B5E52',
  textMuted: '#9C8E80',
  border: '#E8DFD3',

  success: '#2E7D32',
  warning: '#ED8B00',
  danger: '#C62828',
  info: '#1565C0',

  // Order status colors
  statusPending: '#ED8B00',
  statusAccepted: '#1565C0',
  statusPreparing: '#6F4E37',
  statusReady: '#2E7D32',
  statusCompleted: '#5C946E',
  statusCancelled: '#C62828',

  white: '#FFFFFF',
  black: '#000000',
  overlay: 'rgba(0,0,0,0.5)',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 6,
  md: 12,
  lg: 18,
  xl: 24,
  pill: 999,
};

export const typography = {
  h1: { fontSize: 28, fontWeight: '700' as const },
  h2: { fontSize: 22, fontWeight: '700' as const },
  h3: { fontSize: 18, fontWeight: '600' as const },
  title: { fontSize: 16, fontWeight: '600' as const },
  body: { fontSize: 14, fontWeight: '400' as const },
  caption: { fontSize: 12, fontWeight: '400' as const },
  button: { fontSize: 15, fontWeight: '600' as const },
};

export const shadow = {
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
};

export const theme = { colors, spacing, radius, typography, shadow };
export type Theme = typeof theme;
