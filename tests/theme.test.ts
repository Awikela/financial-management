import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { isThemeMode, normalizeThemeMode, resolveTheme } from '../src/shared/theme.ts'

describe('тема оформления', () => {
  it('принимает только auto, light и dark', () => {
    assert.equal(isThemeMode('auto'), true)
    assert.equal(isThemeMode('light'), true)
    assert.equal(isThemeMode('dark'), true)
    assert.equal(isThemeMode('system'), false)
    assert.equal(isThemeMode(''), false)
    assert.equal(isThemeMode(null), false)
  })

  it('неизвестное значение превращает в auto', () => {
    assert.equal(normalizeThemeMode('dark'), 'dark')
    assert.equal(normalizeThemeMode(undefined), 'auto')
    assert.equal(normalizeThemeMode('purple'), 'auto')
  })

  it('в режиме auto берёт тему Windows', () => {
    assert.equal(resolveTheme('auto', 'dark'), 'dark')
    assert.equal(resolveTheme('auto', 'light'), 'light')
    assert.equal(resolveTheme('light', 'dark'), 'light')
    assert.equal(resolveTheme('dark', 'light'), 'dark')
  })
})
