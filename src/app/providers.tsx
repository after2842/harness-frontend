import { useEffect, useMemo, type ReactNode } from 'react'
import { createLocalStorage, createMockRoundtableService } from '@/services'
import { ServiceContext } from './serviceContext'
import { createRoundtableStore } from './store'
import { StoreProvider } from './storeContext'
import { useRoundtableStore } from './useRoundtableStore'

const defaultService = createMockRoundtableService({
  storage: typeof localStorage === 'undefined' ? undefined : createLocalStorage(),
  autoAdvance: false,
})

type AppProvidersProps = {
  children: ReactNode
  service?: typeof defaultService
}

function CatalogLoader({ children }: { children: ReactNode }) {
  const loadCatalog = useRoundtableStore((state) => state.loadCatalog)

  useEffect(() => {
    void loadCatalog()
  }, [loadCatalog])

  return children
}

export function AppProviders({
  children,
  service = defaultService,
}: AppProvidersProps) {
  const store = useMemo(() => createRoundtableStore(service), [service])

  return (
    <ServiceContext.Provider value={service}>
      <StoreProvider store={store}>
        <CatalogLoader>{children}</CatalogLoader>
      </StoreProvider>
    </ServiceContext.Provider>
  )
}
