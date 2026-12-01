import { useSyncExternalStore } from 'react'

// Readers have no accounts, so bookmarks live in this browser only.
const KEY = 'jumba:bookmarks'
const MAX = 100
const listeners = new Set<() => void>()
let cache: string[] | null = null

const read = (): string[] => {
  if (cache) return cache
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    cache = Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string').slice(0, MAX) : []
  } catch {
    cache = [] // storage blocked (private mode, disabled site data)
  }
  return cache
}

const write = (ids: string[]) => {
  cache = ids.slice(0, MAX)
  try {
    localStorage.setItem(KEY, JSON.stringify(cache))
  } catch {
    // Keep working in memory for this visit.
  }
  listeners.forEach((l) => l())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null
      listener()
    }
  }
  window.addEventListener('storage', onStorage) // sync across tabs
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

/** Bookmarked article ids, newest first. */
export const useBookmarks = () => useSyncExternalStore(subscribe, read, () => [])

export const toggleBookmark = (articleId: string) => {
  const ids = read()
  write(ids.includes(articleId) ? ids.filter((id) => id !== articleId) : [articleId, ...ids])
}

export const removeBookmarks = (articleIds: string[]) => write(read().filter((id) => !articleIds.includes(id)))
