import { describe, expect, it } from 'vitest'
import { cn } from './cn'

describe('cn', () => {
  it('keeps custom text sizes next to text colors', () => {
    expect(cn('text-small', 'text-ink')).toBe('text-small text-ink')
    expect(cn('text-meta text-muted', 'text-ink')).toBe('text-meta text-ink')
    expect(cn('text-title', 'text-body')).toBe('text-body')
  })
})
