/**
 * Theme System
 * Cursor-style theme management with light/dark/cyber mode support
 */

export type Theme = 'light' | 'dark' | 'cyber'

// Theme colors - referenced from CSS variables
export const THEME_COLORS = {
  light: {
    bgPrimary: '#ffffff',
    bgSecondary: '#f8f9fa',
    bgTertiary: '#f0f1f3',
    bgHover: '#e8e9eb',
    bgActive: '#dcdee0',
    bgSidebar: '#f3f4f6',
    textPrimary: '#1a1a1a',
    textSecondary: '#4b5563',
    textMuted: '#9ca3af',
    borderPrimary: '#e5e7eb',
    borderSecondary: '#d1d5db',
    accentPrimary: '#3b82f6',
  },
  dark: {
    bgPrimary: '#1e1e1e',
    bgSecondary: '#252526',
    bgTertiary: '#2d2d2d',
    bgHover: '#3c3c3c',
    bgActive: '#4a4a4a',
    bgSidebar: '#181818',
    textPrimary: '#cccccc',
    textSecondary: '#9ca3af',
    textMuted: '#6b7280',
    borderPrimary: '#3c3c3c',
    borderSecondary: '#4a4a4a',
    accentPrimary: '#3b82f6',
  },
  cyber: {
    bgPrimary: '#1A0B2E',
    bgSecondary: '#2D1B4E',
    bgTertiary: '#3D2B5E',
    bgHover: '#4D3B6E',
    bgActive: '#5D4B7E',
    bgSidebar: '#150A24',
    textPrimary: '#F0F0FF',
    textSecondary: '#B8B8D0',
    textMuted: '#8888A0',
    borderPrimary: 'rgba(255, 255, 255, 0.1)',
    borderSecondary: 'rgba(255, 255, 255, 0.15)',
    accentPrimary: '#FF4D8D',
    accentSecondary: '#00F0FF',
    accentGold: '#FFD93D',
  },
} as const

// Theme display names for UI
export const THEME_NAMES: Record<Theme, string> = {
  light: '浅色',
  dark: '深色',
  cyber: '赛博',
}

/**
 * Get the current theme from the document
 */
export function getCurrentTheme(): Theme {
  return (document.documentElement.dataset.theme as Theme) || 'light'
}

/**
 * Set the theme on the document
 */
export function setTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme
  // Persist to storage
  chrome.storage.local.set({ theme })
}

/**
 * Cycle through themes: light -> dark -> cyber -> light
 */
export function cycleTheme(): Theme {
  const current = getCurrentTheme()
  const themes: Theme[] = ['light', 'dark', 'cyber']
  const currentIndex = themes.indexOf(current)
  const nextIndex = (currentIndex + 1) % themes.length
  const next = themes[nextIndex]
  setTheme(next)
  return next
}

/**
 * Toggle between light and dark themes (legacy, for backward compatibility)
 */
export function toggleTheme(): Theme {
  const current = getCurrentTheme()
  if (current === 'cyber') {
    setTheme('light')
    return 'light'
  }
  const next = current === 'light' ? 'dark' : 'light'
  setTheme(next)
  return next
}

/**
 * Initialize theme from storage
 */
export async function initializeTheme(): Promise<Theme> {
  try {
    const result = await chrome.storage.local.get('theme')
    const theme = (result.theme as Theme) || 'light'
    setTheme(theme)
    return theme
  } catch {
    setTheme('light')
    return 'light'
  }
}

/**
 * React hook for theme management is in useTheme.ts
 */
