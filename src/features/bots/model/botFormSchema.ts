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
  'dome',
  'capsule',
  'flower',
] as const

export const BOT_JOB_MAX = 200
export const BOT_NAME_MAX = 20

export const botFormSchema = z.object({
  job: z
    .string()
    .trim()
    .min(1, 'Tell us what this bot should do first.')
    .max(BOT_JOB_MAX, `Keep the job to ${BOT_JOB_MAX} characters.`),
  name: z
    .string()
    .trim()
    .min(1, 'Give this bot a name.')
    .max(BOT_NAME_MAX, `Keep the name to ${BOT_NAME_MAX} characters.`),
  role: z.string().trim().min(1, 'Add a short role.'),
  personality: z.enum(PERSONALITIES),
  look: z.object({
    shape: z.enum(BOT_SHAPES),
    outlined: z.boolean(),
  }),
})

export type BotFormValues = z.infer<typeof botFormSchema>
