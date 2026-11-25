import {PALETTE} from '../styles/paletteV3'
import {LocalStorageKey} from '../types/constEnums'

export type ThemePreference = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

const THEME_PREFERENCES: readonly ThemePreference[] = ['light', 'dark', 'system']

export const isThemePreference = (value: unknown): value is ThemePreference =>
  THEME_PREFERENCES.includes(value as ThemePreference)

export const resolveTheme = (
  preference: ThemePreference,
  systemPrefersDark: boolean
): ResolvedTheme => {
  if (preference === 'system') return systemPrefersDark ? 'dark' : 'light'
  return preference
}

const DEFAULT_THEME_PREFERENCE: ThemePreference = 'system'

const readStoredThemePreference = () => {
  try {
    const stored = window.localStorage.getItem(LocalStorageKey.THEME)
    return isThemePreference(stored) ? stored : null
  } catch {
    return null
  }
}

export const getStoredThemePreference = (): ThemePreference =>
  readStoredThemePreference() ?? DEFAULT_THEME_PREFERENCE

export const hasStoredThemePreference = () => readStoredThemePreference() !== null

export const setStoredThemePreference = (preference: ThemePreference) => {
  try {
    window.localStorage.setItem(LocalStorageKey.THEME, preference)
  } catch {}
}

export const applyTheme = (theme: ResolvedTheme) => {
  document.documentElement.classList.toggle('theme-dark', theme === 'dark')
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', theme === 'dark' ? PALETTE.GRAPE_800 : PALETTE.GRAPE_700)
}
