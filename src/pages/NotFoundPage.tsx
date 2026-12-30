import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <h1 className="font-display text-title">Page not found</h1>
      <p className="mt-2 text-muted">That table or page is not here.</p>
      <Link
        to="/tables"
        className="mt-6 inline-flex min-h-tap items-center font-medium"
      >
        Back to tables
      </Link>
    </main>
  )
}
