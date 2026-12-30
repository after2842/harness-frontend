import { describe, expect, it } from 'vitest'
import { botFormSchema } from './botFormSchema'

describe('botFormSchema', () => {
  it('requires the job before the rest of the bot', () => {
    const result = botFormSchema.safeParse({
      job: '',
      name: 'Nell',
      role: 'Support lead',
      personality: 'Calm',
      look: { shape: 'pill', outlined: true },
    })
    expect(result.success).toBe(false)
  })
})
