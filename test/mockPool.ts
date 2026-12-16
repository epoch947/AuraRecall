import type { TestDatabase } from './pglite'

/**
 * Shared holder for `vi.mock('@/server/db/pool', ...)` factories. Tests assign
 * `database.current` in `beforeAll`, and server modules transparently use PGlite.
 */
export const database: { current: TestDatabase | null } = { current: null }

export const mockPoolModule = () => ({
  getPool: () => database.current!.executor,
  withTransaction: <T>(operation: (client: unknown) => Promise<T>) =>
    database.current!.withTransaction(operation as never),
})
