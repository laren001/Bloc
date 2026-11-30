// Bloc theme tokens — light, dark, and system-match support.
// Off-white is the default. Burnt orange stays the single accent across both modes.

export const lightTheme = {
  mode: 'light',
  background: '#F5F3EF',
  surface: '#FFFFFF',
  border: '#E4E0D8',

  textPrimary: '#14251C',
  textSecondary: '#6B7A70',

  accent: '#C9622A',      // burnt orange — stories ring, likes, hover states
  accentSoft: '#E8B39A',  // lighter tint, for pressed/hover backgrounds
};

export const darkTheme = {
  mode: 'dark',
  background: '#0A0A0A',
  surface: '#161616',
  border: '#262626',

  textPrimary: '#F5F3EF',
  textSecondary: '#8A8A8A',

  accent: '#C9622A',
  accentSoft: '#7A3E1F',
};

// Returns the correct token set for a given mode preference.
// 'system' resolves using the device's current color scheme.
export function resolveTheme(preference, systemScheme) {
  if (preference === 'system') {
    return systemScheme === 'dark' ? darkTheme : lightTheme;
  }
  return preference === 'dark' ? darkTheme : lightTheme;
}

// Typography — a serif display face for headings/wordmark gives an editorial
// feel, paired with the platform's native sans for body copy (no custom font
// files to load, so this works immediately without expo-font extras).
export const typography = {
  fontFamily: {
    serif: 'Georgia',              // headings, wordmark, section titles
    sans: 'System',                // body copy, UI labels
  },
  size: {
    display: 28,
    title: 20,
    subtitle: 16,
    body: 14,
    caption: 12.5,
    tiny: 11,
  },
  weight: {
    regular: '400',
    medium: '600',
    bold: '700',
  },
  // Slightly loosened letter-spacing on headings reads as more editorial.
  letterSpacing: {
    heading: 0.3,
    wordmark: 1.5,
  },
};

// Spacing scale — use these instead of ad-hoc pixel values so rhythm stays
// consistent across screens.
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

// Font-size options exposed in Settings. Each is a multiplier applied on top
// of every typography.size.* value via the scaleFont() helper from
// ThemeContext, so "Large" scales every screen consistently rather than
// needing per-screen overrides.
export const FONT_SCALES = {
  small: { label: 'Small', multiplier: 0.9 },
  medium: { label: 'Medium', multiplier: 1.0 },
  large: { label: 'Large', multiplier: 1.15 },
  xlarge: { label: 'Extra Large', multiplier: 1.3 },
};