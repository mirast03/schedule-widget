/// <reference types="node" />
import { describe, expect, it } from 'vitest'
import { fromBase64url, toBase64url, utf8Decode, utf8Encode } from './bytes'

const samples = ['', 'a', 'ab', 'abc', 'Calculus A-204', 'Қазақ тілі', 'Математика 1.1.241K', 'emoji 🎉 ok', '€ ✓ ü']

describe('utf-8 and base64url', () => {
  it('matches the platform encoders', () => {
    for (const s of samples) {
      const bytes = utf8Encode(s)
      expect(bytes).toEqual([...new TextEncoder().encode(s)])
      expect(toBase64url(bytes)).toBe(Buffer.from(s).toString('base64url'))
      expect(utf8Decode(fromBase64url(toBase64url(bytes)))).toBe(s)
    }
  })
  it('accepts standard base64 with padding', () => {
    expect(utf8Decode(fromBase64url(Buffer.from('Қазақ?').toString('base64')))).toBe('Қазақ?')
  })
  it('rejects broken input', () => {
    expect(() => fromBase64url('@@@')).toThrow()
    expect(() => fromBase64url('abcde')).toThrow()
    expect(() => utf8Decode([0xff])).toThrow()
    expect(() => utf8Decode([0xd0])).toThrow()
    expect(() => utf8Decode([0xc0, 0x80])).toThrow()
  })
})
