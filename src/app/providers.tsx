import { useEffect, type ReactNode } from 'react'
import { createLocalStorage, createMockRoundtableService } from '@/services'
import { ServiceContext } from './serviceContext'
import { useRoundtableStore } from './store'

const defaultService = createMockRoundtableService({
  storage: typeof localStorage === 'undefined' ? undefined : createLocalStorage(),
})

type AppProvidersProps = {
  children: ReactNode
  service?: typeof defaultService
}

export function AppProviders({
  children,
  service = defaultService,
}: AppProvidersProps) {
  const loadCatalog = useRoundtableStore((state) => state.loadCatalog)

  useEffect(() => {
    void loadCatalog(service)
  }, [loadCatalog, service])

  return <ServiceContext.Provider value={service}>{children}</ServiceContext.Provider>
}
