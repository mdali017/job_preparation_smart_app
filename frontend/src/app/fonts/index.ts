import localFont from 'next/font/local';

/**
 * The files are part of the project (from the @fontsource-variable packages, version 6.0.0),
 * so a build does not depend on Google Fonts. Each font only covers its own script: Inter
 * must leave Bangla, and the joiners inside Bangla words, to Noto Sans Bengali.
 */
export const inter = localFont({
  src: './inter.woff2',
  weight: '100 900',
  variable: '--font-inter',
  display: 'swap',
  declarations: [
    {
      prop: 'unicode-range',
      value:
        'U+0, U+20-7E, U+A0-AC, U+AE-FF, U+131, U+152-153, U+2BB-2BC, U+2C6, U+2DA, U+2DC, U+300-301, U+303-304, U+308-309, U+323, U+2002, U+2009, U+200B, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2032-2033, U+2039-203A, U+2044, U+20AC, U+2122, U+2191, U+2193, U+2212, U+FEFF',
    },
  ],
});

export const notoSansBengali = localFont({
  src: './noto-sans-bengali.woff2',
  weight: '100 900',
  variable: '--font-bengali',
  display: 'swap',
  declarations: [
    {
      prop: 'unicode-range',
      value:
        'U+0, U+D, U+20, U+A0, U+2BC, U+951-952, U+964-965, U+980-983, U+985-98C, U+98F-990, U+993-9A8, U+9AA-9B0, U+9B2, U+9B6-9B9, U+9BC-9C4, U+9C7-9C8, U+9CB-9CE, U+9D7, U+9DC-9DD, U+9DF-9E3, U+9E6-9FE, U+1CD0, U+1CD2, U+1CD5-1CD6, U+1CD8, U+1CE1, U+1CEA, U+1CED, U+1CF2, U+1CF5-1CF7, U+200B-200D, U+20B9, U+25CC, U+A8F1',
    },
  ],
});

export const jetbrainsMono = localFont({
  src: './jetbrains-mono.woff2',
  weight: '100 800',
  variable: '--font-jetbrains-mono',
  display: 'swap',
  declarations: [
    {
      prop: 'unicode-range',
      value:
        'U+D, U+20-7E, U+A0-FF, U+131, U+152-153, U+2BC, U+2C6, U+2DA, U+2DC, U+300-301, U+303-304, U+308-309, U+323, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2032-2033, U+2039-203A, U+2044, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF',
    },
  ],
});
