import { createContext, useContext } from 'react'
import type { RoundtableService } from '@/services'

export const ServiceContext = createContext<RoundtableService | null>(null)

export function useRoundtableService(): RoundtableService {
  const service = useContext(ServiceContext)
  if (!service) {
    throw new Error('RoundtableService is missing from the tree')
  }
  return service
}
