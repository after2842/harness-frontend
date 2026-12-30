import { STORAGE_KEY } from '@/lib/constants'
import type { RoundtableSnapshot } from '@/services/types'
import { parseSnapshot } from './snapshotSchema'

export type SnapshotStorage = {
  read(): RoundtableSnapshot | null
  write(snapshot: RoundtableSnapshot): void
}

export function createMemoryStorage(
  initial: RoundtableSnapshot | null = null,
): SnapshotStorage {
  let snapshot = initial
  return {
    read: () => snapshot,
    write: (next) => {
      snapshot = next
    },
  }
}

export function createLocalStorage(): SnapshotStorage {
  return {
    read: () => {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) {
        return null
      }
      try {
        return parseSnapshot(JSON.parse(raw) as unknown)
      } catch {
        return null
      }
    },
    write: (snapshot) => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
    },
  }
}
