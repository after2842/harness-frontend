import { z } from 'zod'

export const PERSONALITIES = ['Warm', 'Direct', 'Calm', 'Playful'] as const
export const BOT_SHAPES = [
  'circle',
  'triangle',
  'square',
  'arch',
  'pill',
  'diamond',
  'hex',
] as const

export const botFormSchema = z.object({
  job: z.string().trim().min(1, 'Tell us what this bot should do first.'),
  name: z.string().trim().min(1, 'Give this bot a name.'),
  role: z.string().trim().min(1, 'Add a short role.'),
  personality: z.enum(PERSONALITIES),
  look: z.object({
    shape: z.enum(BOT_SHAPES),
    outlined: z.boolean(),
  }),
})

export type BotFormValues = z.infer<typeof botFormSchema>
