import { useEffect } from 'react'
import { BotAvatar } from '@/features/bots'
import { ButtonLink } from '@/components/ui'
import { Brand } from '@/app/layout/Brand'
import { useRoundtableStore } from '@/app/useRoundtableStore'

export function NotFoundPage() {
  const tables = useRoundtableStore((state) => state.tables)
  const loadCatalog = useRoundtableStore((state) => state.loadCatalog)
  const first = tables[0]

  useEffect(() => {
    void loadCatalog()
  }, [loadCatalog])

  return (
    <main className="flex min-h-dvh flex-col bg-bg">
      <header className="px-6 py-4">
        <Brand />
      </header>
      <section className="flex flex-1 flex-col items-center justify-center px-6 text-center">
        <span className="mb-6 grid size-24 place-items-center rounded-full border border-dashed border-line-strong">
          <BotAvatar
            look={{ shape: 'triangle', outlined: false }}
            personality="Direct"
            size={36}
          />
        </span>
        <p className="text-meta text-muted">404</p>
        <h1 className="mt-2 font-display text-title">This table isn’t here</h1>
        <p className="mt-2 max-w-sm text-muted">
          It may have been deleted, or the link is wrong.
        </p>
        {first ? (
          <ButtonLink to={`/tables/${first.id}`} variant="primary" className="mt-6">
            Open {first.title}
          </ButtonLink>
        ) : (
          <ButtonLink to="/tables/new" variant="primary" className="mt-6">
            New table
          </ButtonLink>
        )}
      </section>
    </main>
  )
}
