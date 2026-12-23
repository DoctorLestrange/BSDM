export type ThemeId = 'paper' | 'sepia' | 'slate' | 'hacker' | 'nord';
export type ReadingFontFamily = 'serif' | 'sans' | 'mono';
export type ParagraphSpacing = 'tight' | 'balanced' | 'airy';
export type ContentWidth = 'narrow' | 'standard' | 'wide' | 'full';

export interface ThemeMeta {
  id: ThemeId;
  label: string;
  subtitle: string;
  isDark: boolean;
  swatch: {
    canvas: string;
    surface: string;
    border: string;
    text: string;
    accent: string;
  };
}

export const THEMES: ThemeMeta[] = [
  {
    id: 'paper',
    label: 'Paper',
    subtitle: 'Crisp editorial light',
    isDark: false,
    swatch: {
      canvas: '#f7f6f2',
      surface: '#ffffff',
      border: '#e2dfd7',
      text: '#16181d',
      accent: '#1d3c6a',
    },
  },
  {
    id: 'sepia',
    label: 'Sepia',
    subtitle: 'Warm study parchment',
    isDark: false,
    swatch: {
      canvas: '#f3ece0',
      surface: '#faf5ec',
      border: '#ddd2bf',
      text: '#2c2219',
      accent: '#8d4c21',
    },
  },
  {
    id: 'slate',
    label: 'Slate',
    subtitle: 'Balanced dark reading',
    isDark: true,
    swatch: {
      canvas: '#101319',
      surface: '#161b24',
      border: '#262f3f',
      text: '#e8edf5',
      accent: '#7aa7f9',
    },
  },
  {
    id: 'hacker',
    label: 'Operator',
    subtitle: 'Modern stealth teal',
    isDark: true,
    swatch: {
      canvas: '#090e13',
      surface: '#101720',
      border: '#1e2c3b',
      text: '#dce8f1',
      accent: '#39d9b7',
    },
  },
  {
    id: 'nord',
    label: 'Arctic',
    subtitle: 'Calm blue-grey dark',
    isDark: true,
    swatch: {
      canvas: '#1b2029',
      surface: '#232934',
      border: '#343d4d',
      text: '#e6ebf2',
      accent: '#88c0d0',
    },
  },
];

export const THEME_IDS: ThemeId[] = THEMES.map((t) => t.id);

export interface ReaderSettings {
  fontFamily: ReadingFontFamily;
  fontSize: number;
  lineHeight: number;
  paragraphSpacing: ParagraphSpacing;
  contentWidth: ContentWidth;
  codeFontSize: number;
  reduceMotion: boolean;
  showProgressBar: boolean;
}

export const DEFAULT_READER_SETTINGS: ReaderSettings = {
  fontFamily: 'serif',
  fontSize: 17,
  lineHeight: 1.78,
  paragraphSpacing: 'balanced',
  contentWidth: 'standard',
  codeFontSize: 13,
  reduceMotion: false,
  showProgressBar: true,
};

export const TERMS_VERSION = '2026-12';

export interface ReadingProgressState {
  completedChapters: string[];
  bookmarkedChapters: string[];
  completedLabs: string[];
  theme: ThemeId;
  settings: ReaderSettings;
  acceptedTermsVersion: string | null;
}

export const DEFAULT_PROGRESS: ReadingProgressState = {
  completedChapters: [],
  bookmarkedChapters: [],
  completedLabs: [],
  theme: 'paper',
  settings: { ...DEFAULT_READER_SETTINGS },
  acceptedTermsVersion: null,
};

export const PROGRESS_STORAGE_KEY = 'burp_field_guide_state_v1';

const VALID_FONTS: ReadingFontFamily[] = ['serif', 'sans', 'mono'];
const VALID_SPACINGS: ParagraphSpacing[] = ['tight', 'balanced', 'airy'];
const VALID_WIDTHS: ContentWidth[] = ['narrow', 'standard', 'wide', 'full'];

export function isDarkTheme(theme: ThemeId): boolean {
  return THEMES.find((t) => t.id === theme)?.isDark ?? false;
}

export function getNextTheme(current: ThemeId): ThemeId {
  const idx = THEME_IDS.indexOf(current);
  return THEME_IDS[(idx + 1) % THEME_IDS.length];
}

export function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

export function normalizeTheme(value: unknown): ThemeId {
  if (typeof value === 'string') {
    if (THEME_IDS.includes(value as ThemeId)) return value as ThemeId;
    // Migrate legacy v1 binary themes seamlessly
    if (value === 'dark') return 'slate';
    if (value === 'light') return 'paper';
  }
  return DEFAULT_PROGRESS.theme;
}

export function normalizeSettings(raw: unknown): ReaderSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_READER_SETTINGS };
  }
  const obj = raw as Partial<ReaderSettings>;
  return {
    fontFamily: VALID_FONTS.includes(obj.fontFamily as ReadingFontFamily)
      ? (obj.fontFamily as ReadingFontFamily)
      : DEFAULT_READER_SETTINGS.fontFamily,
    fontSize: Math.round(clampNumber(obj.fontSize, DEFAULT_READER_SETTINGS.fontSize, 14, 22)),
    lineHeight: Number(clampNumber(obj.lineHeight, DEFAULT_READER_SETTINGS.lineHeight, 1.45, 2.05).toFixed(2)),
    paragraphSpacing: VALID_SPACINGS.includes(obj.paragraphSpacing as ParagraphSpacing)
      ? (obj.paragraphSpacing as ParagraphSpacing)
      : DEFAULT_READER_SETTINGS.paragraphSpacing,
    contentWidth: VALID_WIDTHS.includes(obj.contentWidth as ContentWidth)
      ? (obj.contentWidth as ContentWidth)
      : DEFAULT_READER_SETTINGS.contentWidth,
    codeFontSize: Math.round(clampNumber(obj.codeFontSize, DEFAULT_READER_SETTINGS.codeFontSize, 12, 16)),
    reduceMotion: typeof obj.reduceMotion === 'boolean' ? obj.reduceMotion : DEFAULT_READER_SETTINGS.reduceMotion,
    showProgressBar:
      typeof obj.showProgressBar === 'boolean'
        ? obj.showProgressBar
        : DEFAULT_READER_SETTINGS.showProgressBar,
  };
}

export function deserializeProgress(raw: string | null): ReadingProgressState {
  if (!raw) return { ...DEFAULT_PROGRESS, settings: { ...DEFAULT_READER_SETTINGS } };
  try {
    const parsed = JSON.parse(raw) as Partial<ReadingProgressState> & { theme?: unknown };
    const toStringArray = (val: unknown): string[] =>
      Array.isArray(val) ? Array.from(new Set(val.filter((item): item is string => typeof item === 'string'))) : [];
    return {
      completedChapters: toStringArray(parsed.completedChapters),
      bookmarkedChapters: toStringArray(parsed.bookmarkedChapters),
      completedLabs: toStringArray(parsed.completedLabs),
      theme: normalizeTheme(parsed.theme),
      settings: normalizeSettings(parsed.settings),
      acceptedTermsVersion:
        typeof parsed.acceptedTermsVersion === 'string' && parsed.acceptedTermsVersion.trim().length > 0
          ? parsed.acceptedTermsVersion
          : null,
    };
  } catch {
    return { ...DEFAULT_PROGRESS, settings: { ...DEFAULT_READER_SETTINGS } };
  }
}

export function toggleId(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

export function computeCompletionPercent(completed: string[], totalCount: number): number {
  if (totalCount <= 0) return 0;
  const uniqueCount = new Set(completed).size;
  return Math.min(100, Math.round((uniqueCount / totalCount) * 100));
}

export function getParagraphGapCss(spacing: ParagraphSpacing): string {
  switch (spacing) {
    case 'tight':
      return '0.9rem';
    case 'airy':
      return '1.7rem';
    case 'balanced':
    default:
      return '1.25rem';
  }
}

export function getContentWidthCss(width: ContentWidth): string {
  switch (width) {
    case 'narrow':
      return '60ch';
    case 'wide':
      return '86ch';
    case 'full':
      return '100%';
    case 'standard':
    default:
      return '72ch';
  }
}

export function getFontFamilyCss(family: ReadingFontFamily): string {
  switch (family) {
    case 'sans':
      return '"Schibsted Grotesk", ui-sans-serif, system-ui, sans-serif';
    case 'mono':
      return '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
    case 'serif':
    default:
      return '"Lora", ui-serif, Georgia, Cambria, serif';
  }
}
