import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button, TextField } from '@/components/ui'
import { useRoundtableService } from '@/app/serviceContext'
import { useRoundtableStore } from '@/app/store'

export function NewTablePage() {
  const navigate = useNavigate()
  const service = useRoundtableService()
  const createTable = useRoundtableStore((state) => state.createTable)
  const [prompt, setPrompt] = useState('')

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-5 py-6">
      <Link
        to="/tables"
        className="mb-8 inline-flex min-h-tap items-center text-small font-medium"
      >
        Back to tables
      </Link>
      <h1 className="font-display text-title">New table</h1>
      <p className="mt-2 mb-6 text-muted">What do you need help with?</p>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          const trimmed = prompt.trim()
          if (!trimmed) {
            return
          }
          void createTable(service, trimmed).then((table) => {
            void navigate(`/tables/${table.id}`)
          })
        }}
      >
        <TextField
          label="Your question"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
        />
        <Button type="submit" variant="primary">
          Start
        </Button>
      </form>
    </main>
  )
}
