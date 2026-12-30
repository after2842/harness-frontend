import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button, TextField } from '@/components/ui'
import { Brand } from '@/app/layout/Brand'
import { useRoundtableService } from '@/app/serviceContext'
import { useRoundtableStore } from '@/app/store'

export function FirstRunPage() {
  const navigate = useNavigate()
  const service = useRoundtableService()
  const createTable = useRoundtableStore((state) => state.createTable)
  const tables = useRoundtableStore((state) => state.tables)
  const [prompt, setPrompt] = useState('')

  return (
    <main className="flex min-h-dvh flex-col bg-bg">
      <header className="flex items-center justify-between px-6 py-4">
        <Brand />
        {tables.length > 0 ? (
          <Link to="/tables" className="text-small font-medium text-muted">
            Tables
          </Link>
        ) : null}
      </header>
      <section className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-5 pb-12 text-center">
        <h1 className="font-display text-display">What do you need help with?</h1>
        <p className="mt-3 mb-10 text-muted">A few bots will sit down and help.</p>
        <form
          className="flex w-full flex-col gap-4"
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
            placeholder="e.g. We launch in 6 weeks with $2,000. Where do I start?"
          />
          <Button type="submit" variant="primary">
            Start
          </Button>
        </form>
      </section>
    </main>
  )
}
