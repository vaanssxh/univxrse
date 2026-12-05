export const colors = {
  // Main palette — Project Turntable (light "cream + ink"). Mirrors globals.css.
  background: '#F5EBDD',
  cardBackground: '#FFFDFA',
  primaryAccent: '#F45A4D',
  secondaryAccent: '#D9453A',
  warmBeige: '#21191D', // now maps to ink — text/wordmark tone
  primaryText: '#21191D',
  mutedText: '#6E5D63',

  // Turntable accents
  ink: '#21191D',
  inkSoft: '#3A2C33',
  cream: '#F5EBDD',
  pink: '#FBE4E2',
  white: '#FFFDFA',
  coral: '#F45A4D',
  coralDeep: '#D9453A',
  blue: '#0788E8',
  yellow: '#FFD02F',

  // Derived border colors
  borderLight: '#E4CDBD',
  borderMedium: '#3A2C33',
  borderDark: '#21191D',

  // Semantic aliases
  border: '#21191D',
  borderHover: '#3A2C33',
  borderSoft: '#E4CDBD',
  focusRing: '#F45A4D',

  // Status colors
  success: '#2E8B6B',
  warning: '#B7791F',
  error: '#D9453A',
  info: '#0788E8',
} as const;

export const typography = {
  fontFamilies: {
    pixel: '"Press Start 2P", "VT323", "Courier New", monospace',
    pixelFallback: '"VT323", "Press Start 2P", monospace',
    display: '"Bricolage Grotesque", "DM Sans", "Inter", system-ui, sans-serif',
    sans: '"DM Sans", "Inter", system-ui, -apple-system, sans-serif',
    mono: '"JetBrains Mono", "Fira Code", "SF Mono", monospace',
  },
  fontSizes: {
    xs: '0.625rem', // 10px
    sm: '0.75rem', // 12px
    base: '0.875rem', // 14px
    lg: '1rem', // 16px
    xl: '1.125rem', // 18px
    '2xl': '1.25rem', // 20px
    '3xl': '1.5rem', // 24px
    '4xl': '2rem', // 32px
    '5xl': '3rem', // 48px
  },
  fontWeights: {
    normal: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
  },
  lineHeights: {
    tight: '1.1',
    normal: '1.5',
    relaxed: '1.75',
  },
} as const;

export const spacing = {
  0: '0',
  1: '0.25rem', // 4px
  2: '0.5rem', // 8px
  3: '0.75rem', // 12px
  4: '1rem', // 16px
  5: '1.25rem', // 20px
  6: '1.5rem', // 24px
  8: '2rem', // 32px
  10: '2.5rem', // 40px
  12: '3rem', // 48px
  16: '4rem', // 64px
  20: '5rem', // 80px
  24: '6rem', // 96px,
} as const;

export const borderRadius = {
  none: '0',
  sm: '2px',
  base: '4px',
  md: '6px',
  lg: '8px',
  xl: '14px',
  full: '9999px',
} as const;

export const shadows = {
  sm: '0 1px 2px 0 rgba(33, 25, 29, 0.12)',
  base: '0 4px 6px -1px rgba(33, 25, 29, 0.1), 0 2px 4px -2px rgba(33, 25, 29, 0.08)',
  md: '0 10px 15px -3px rgba(33, 25, 29, 0.1), 0 4px 6px -4px rgba(33, 25, 29, 0.08)',
  lg: '0 20px 25px -5px rgba(33, 25, 29, 0.12), 0 8px 10px -6px rgba(33, 25, 29, 0.08)',
  // Hard ink offset shadows (Turntable signature)
  pixel: '4px 4px 0 0 #21191D',
  pixelHover: '4px 6px 0 0 #21191D',
  // Tactile button physics — correction #1
  tactileDefault: '0 5px 0 0 #21191D',
  tactileHover: '0 7px 0 0 #21191D',
  tactileActive: '0 0 0 0 #21191D',
} as const;

export const transitions = {
  fast: '150ms cubic-bezier(0.22, 1, 0.36, 1)',
  base: '200ms cubic-bezier(0.22, 1, 0.36, 1)',
  slow: '300ms cubic-bezier(0.22, 1, 0.36, 1)',
} as const;

export const zIndex = {
  dropdown: 100,
  sticky: 200,
  modal: 300,
  popover: 400,
  tooltip: 500,
} as const;

export const breakpoints = {
  sm: '640px',
  md: '768px',
  lg: '1024px',
  xl: '1280px',
  '2xl': '1536px',
} as const;

export type ColorTokens = typeof colors;
export type TypographyTokens = typeof typography;
export type SpacingTokens = typeof spacing;
export type BorderRadiusTokens = typeof borderRadius;
export type ShadowTokens = typeof shadows;
export type TransitionTokens = typeof transitions;
export type ZIndexTokens = typeof zIndex;
export type BreakpointTokens = typeof breakpoints;
