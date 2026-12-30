import { useContext } from 'react'
import { useStore } from 'zustand'
import { StoreContext, type RoundtableStore } from './store'

export function useRoundtableStore<T>(selector: (state: RoundtableStore) => T): T {
  const store = useContext(StoreContext)
  if (!store) {
    throw new Error('Roundtable store is missing from the tree')
  }
  return useStore(store, selector)
}
