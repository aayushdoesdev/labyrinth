import "server-only"

/**
 * A very short-lived, in-process cache for database reads.
 *
 * Next renders each page more than once per visit (a prerender pass and the
 * real render), and it prefetches every page linked from the sidebar in the
 * background. Each of those used to load everything from the database again.
 * Sharing one load for a few seconds turns dozens of database round trips per
 * visit into one.
 *
 * Anything that changes data (every server action) calls `invalidateShared()`,
 * so you never see a stale page after saving something.
 */

const TTL_MS = 4000

type Entry = { promise: Promise<unknown>; settledAt: number | null; version: number }
const g = globalThis as unknown as { __lbShared?: Map<string, Entry>; __lbVersion?: number }

function store() {
  return (g.__lbShared ??= new Map())
}

export function shared<T>(key: string, load: () => Promise<T>): Promise<T> {
  const map = store()
  const version = g.__lbVersion ?? 0
  const hit = map.get(key)
  if (hit && hit.version === version && (hit.settledAt === null || Date.now() - hit.settledAt < TTL_MS)) return hit.promise as Promise<T>
  const entry: Entry = { promise: Promise.resolve(), settledAt: null, version }
  entry.promise = load().then(
    (value) => {
      entry.settledAt = Date.now()
      return value
    },
    (err) => {
      if (map.get(key) === entry) map.delete(key)
      throw err
    }
  )
  map.set(key, entry)
  // Keep the map small: drop anything expired.
  for (const [k, e] of map) if (e.settledAt !== null && Date.now() - e.settledAt >= TTL_MS) map.delete(k)
  return entry.promise as Promise<T>
}

/** Forget every shared read. Call after any change to the data. */
export function invalidateShared() {
  g.__lbVersion = (g.__lbVersion ?? 0) + 1
  store().clear()
}
