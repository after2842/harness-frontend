import type { ReactNode } from 'react'
import { StoreContext, type RoundtableStoreApi } from './store'

type StoreProviderProps = {
  store: RoundtableStoreApi
  children: ReactNode
}

export function StoreProvider({ store, children }: StoreProviderProps) {
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
}
