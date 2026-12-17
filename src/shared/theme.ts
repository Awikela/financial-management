import type { ResolvedTheme, ThemeMode } from './types'

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'auto' || value === 'light' || value === 'dark'
}

export function normalizeThemeMode(value: unknown): ThemeMode {
  return isThemeMode(value) ? value : 'auto'
}

/** Какая тема реально применяется: при auto берём текущую тему Windows. */
export function resolveTheme(mode: ThemeMode, system: ResolvedTheme): ResolvedTheme {
  return mode === 'auto' ? system : mode
}
