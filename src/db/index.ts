import "server-only"
import { createDb } from "./client"
import * as schema from "./schema"

type DB = ReturnType<typeof createDb>

// One client per process, even if Next loads this module in more than one bundle
// (and across dev hot reloads).
const g = globalThis as unknown as { __labyrinthDb?: DB }

/** Connects on first use, so builds and tooling don't need the database URL. */
export const db = new Proxy({} as DB, {
  get(_, prop) {
    g.__labyrinthDb ??= createDb()
    const instance = g.__labyrinthDb
    const value = Reflect.get(instance, prop, instance)
    return typeof value === "function" ? value.bind(instance) : value
  },
})

export { schema }
