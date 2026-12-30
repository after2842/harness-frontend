import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button, Chip, TextField } from '@/components/ui'
import { BotAvatar } from './BotAvatar'
import {
  botFormSchema,
  PERSONALITIES,
  type BotFormValues,
} from '../model/botFormSchema'
import { nextAvailableLook } from '../model/looks'
import type { BotLook } from '@/services/types'

type BotFormProps = {
  title: string
  submitLabel: string
  defaultValues: BotFormValues
  usedLooks: BotLook[]
  appliesToTables?: string[]
  onSubmit: (values: BotFormValues) => void | Promise<void>
  onClose: () => void
  dirtyGuard?: boolean
}

export function BotForm({
  title,
  submitLabel,
  defaultValues,
  usedLooks,
  appliesToTables = [],
  onSubmit,
  onClose,
}: BotFormProps) {
  const form = useForm<BotFormValues>({
    resolver: zodResolver(botFormSchema),
    defaultValues,
    mode: 'onSubmit',
  })
  const values = form.watch()
  const unchanged = JSON.stringify(values) === JSON.stringify(defaultValues)

  return (
    <form
      className="flex h-full flex-col"
      onSubmit={form.handleSubmit(async (next) => {
        await onSubmit(next)
      })}
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-title">{title}</h2>
        <button
          type="button"
          className="inline-flex min-h-tap items-center px-2 text-small"
          onClick={onClose}
        >
          Close
        </button>
      </div>
      <TextField
        label="What’s their job?"
        multiline
        error={form.formState.errors.job?.message}
        {...form.register('job')}
      />
      <div className="mt-4">
        <TextField
          label="Name"
          error={form.formState.errors.name?.message}
          {...form.register('name')}
        />
      </div>
      <p className="mt-4 mb-2 text-small font-medium text-muted">Personality</p>
      <div className="flex flex-wrap gap-2">
        {PERSONALITIES.map((personality) => (
          <Chip
            key={personality}
            selected={values.personality === personality}
            onClick={() =>
              form.setValue('personality', personality, { shouldDirty: true })
            }
          >
            {personality}
          </Chip>
        ))}
      </div>
      <p className="mt-4 mb-2 text-small font-medium text-muted">Look</p>
      <div className="flex items-center gap-3">
        <BotAvatar look={values.look} personality={values.personality} size={56} />
        <Button
          onClick={() =>
            form.setValue('look', nextAvailableLook(usedLooks, values.look), {
              shouldDirty: true,
            })
          }
        >
          Shuffle
        </Button>
      </div>
      <div className="mt-auto pt-6">
        {appliesToTables.length > 1 ? (
          <p className="mb-3 text-center text-small text-muted">
            <b className="block font-medium text-ink">
              Applies to all {appliesToTables.length} tables
            </b>
            {appliesToTables.join(', ')}
          </p>
        ) : null}
        <Button
          type="submit"
          variant="primary"
          className="w-full"
          disabled={unchanged && title.startsWith('Edit')}
        >
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
