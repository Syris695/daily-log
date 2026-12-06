export interface AppIconOption {
  id: string;
  label: string;
  icon192: string;
  icon512: string;
  iconMaskable512: string;
}

export const APP_ICON_STORAGE_KEY = 'traker_app_icon_v1';
export const DEFAULT_APP_ICON_ID = 'obsidian-gloss';

const ICON_DEFINITIONS: ReadonlyArray<{ id: string; label: string }> = [
  // Row 1
  { id: 'obsidian-gloss', label: 'Obsidian Gloss' },
  { id: 'matte-charcoal', label: 'Matte Charcoal' },
  { id: 'halo-noir', label: 'Halo Noir' },
  { id: 'pebble-leather', label: 'Pebble Leather' },
  // Row 2
  { id: 'brushed-steel', label: 'Brushed Steel' },
  { id: 'midnight-wave', label: 'Midnight Wave' },
  { id: 'electric-indigo', label: 'Electric Indigo' },
  { id: 'emerald-glass', label: 'Emerald Glass' },
  // Row 3
  { id: 'piano-black', label: 'Piano Black' },
  { id: 'amber-glow', label: 'Amber Glow' },
  { id: 'carbon-weave', label: 'Carbon Weave' },
  { id: 'slate-frost', label: 'Slate Frost' },
  // Row 4
  { id: 'arctic-azure', label: 'Arctic Azure' },
  { id: 'teal-aurora', label: 'Teal Aurora' },
  { id: 'sunset-prism', label: 'Sunset Prism' },
  { id: 'violet-bloom', label: 'Violet Bloom' },
  // Row 5
  { id: 'black-marble', label: 'Black Marble' },
  { id: 'silver-silk', label: 'Silver Silk' },
  { id: 'misty-peaks', label: 'Misty Peaks' },
  { id: 'matrix-emerald', label: 'Matrix Emerald' },
];

export const APP_ICON_OPTIONS: readonly AppIconOption[] = ICON_DEFINITIONS.map(({ id, label }) => ({
  id,
  label,
  icon192: `/app-icons/${id}-192.png`,
  icon512: `/app-icons/${id}-512.png`,
  iconMaskable512: `/app-icons/${id}-maskable-512.png`,
}));

export function getAppIconOption(id: string | null | undefined): AppIconOption {
  return APP_ICON_OPTIONS.find((opt) => opt.id === id) ?? APP_ICON_OPTIONS[0];
}

export function loadSavedAppIconId(): string {
  try {
    const saved = localStorage.getItem(APP_ICON_STORAGE_KEY);
    if (saved && APP_ICON_OPTIONS.some((opt) => opt.id === saved)) {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_APP_ICON_ID;
}

export function saveAppIconId(id: string): void {
  try {
    localStorage.setItem(APP_ICON_STORAGE_KEY, id);
  } catch {
    // Ignore storage quota errors
  }
}

let activeManifestBlobUrl: string | null = null;

export function applyAppIconToDocument(iconId: string): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const option = getAppIconOption(iconId);

  // 1. Update favicon (<link rel="icon">)
  let faviconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!faviconLink) {
    faviconLink = document.createElement('link');
    faviconLink.rel = 'icon';
    document.head.appendChild(faviconLink);
  }
  faviconLink.type = 'image/png';
  faviconLink.setAttribute('sizes', '192x192');
  faviconLink.href = option.icon192;

  // 2. Update iOS touch icon (<link rel="apple-touch-icon">)
  let appleTouchLink = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
  if (!appleTouchLink) {
    appleTouchLink = document.createElement('link');
    appleTouchLink.rel = 'apple-touch-icon';
    document.head.appendChild(appleTouchLink);
  }
  appleTouchLink.href = option.icon512;

  // 3. Update Web App Manifest (<link rel="manifest">) with absolute URLs for the selected variant
  const origin = window.location.origin;
  const isDark = document.documentElement.classList.contains('dark');
  const manifestPayload = {
    id: `${origin}/`,
    name: 'Traker',
    short_name: 'Traker',
    description: 'Minimal personal daily task tracker and time log.',
    theme_color: isDark ? '#0a0a0a' : '#ffffff',
    background_color: isDark ? '#0a0a0a' : '#ffffff',
    display: 'standalone',
    start_url: `${origin}/`,
    scope: `${origin}/`,
    icons: [
      {
        src: `${origin}${option.icon192}`,
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: `${origin}${option.icon512}`,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: `${origin}${option.iconMaskable512}`,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };

  try {
    const blob = new Blob([JSON.stringify(manifestPayload)], {
      type: 'application/manifest+json',
    });
    const nextUrl = URL.createObjectURL(blob);

    let manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (!manifestLink) {
      manifestLink = document.createElement('link');
      manifestLink.rel = 'manifest';
      document.head.appendChild(manifestLink);
    }
    manifestLink.href = nextUrl;

    if (activeManifestBlobUrl) {
      URL.revokeObjectURL(activeManifestBlobUrl);
    }
    activeManifestBlobUrl = nextUrl;
  } catch {
    // Fallback silently if Blob manifest creation is unavailable
  }
}
