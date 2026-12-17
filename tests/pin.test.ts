import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { isValidPin, normalizePinInput } from '../src/shared/pin.ts'

describe('PIN', () => {
  it('принимает 4–6 цифр', () => {
    assert.equal(isValidPin('1234'), true)
    assert.equal(isValidPin('123456'), true)
  })

  it('не принимает короткий, длинный или нецифровой PIN', () => {
    assert.equal(isValidPin('123'), false)
    assert.equal(isValidPin('1234567'), false)
    assert.equal(isValidPin('12a4'), false)
    assert.equal(isValidPin(''), false)
    assert.equal(isValidPin(' 1234'), false)
  })

  it('очищает ввод от лишних символов и ограничивает длину', () => {
    assert.equal(normalizePinInput('12a3б4'), '1234')
    assert.equal(normalizePinInput('123456789'), '123456')
    assert.equal(normalizePinInput('abc'), '')
  })
})
