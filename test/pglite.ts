import fs from 'node:fs'
import path from 'node:path'
import { PGlite, type Transaction } from '@electric-sql/pglite'
import { vector } from '@electric-sql/pglite-pgvector'

type Queryable = Pick<PGlite, 'query'> | Transaction

export interface TestExecutor {
  query<R = Record<string, unknown>>(
    text: string,
    params?: unknown[],
  ): Promise<{ rows: R[]; rowCount: number }>
}

function adapt(db: Queryable): TestExecutor {
  return {
    async query<R>(text: string, params: unknown[] = []) {
      const result = await db.query<R>(text, params)
      return { rows: result.rows, rowCount: result.affectedRows || result.rows.length }
    },
  }
}

/** An in-process PostgreSQL with pgvector and every production migration applied. */
export async function createTestDatabase() {
  const pg = await PGlite.create({ extensions: { vector } })
  const directory = path.join(process.cwd(), 'database', 'migrations')
  for (const file of fs
    .readdirSync(directory)
    .filter((f) => f.endsWith('.sql'))
    .sort()) {
    await pg.exec(fs.readFileSync(path.join(directory, file), 'utf8'))
  }
  const executor = adapt(pg)
  return {
    pg,
    executor,
    withTransaction: <T>(operation: (client: TestExecutor) => Promise<T>) =>
      pg.transaction((tx) => operation(adapt(tx))),
    async createUser(overrides: { role?: string; email?: string } = {}) {
      const { rows } = await executor.query<{ id: string }>(
        `INSERT INTO users (auth_provider, auth_subject, email, role)
         VALUES ('clerk', gen_random_uuid()::text, $1, $2) RETURNING id`,
        [overrides.email ?? null, overrides.role ?? 'USER'],
      )
      return rows[0].id
    },
    close: () => pg.close(),
  }
}

export type TestDatabase = Awaited<ReturnType<typeof createTestDatabase>>

/** Shape of `UserRecord` for services that take the current user. */
export function testUser(id: string, role: 'USER' | 'ADMIN' = 'USER') {
  const now = new Date().toISOString()
  return {
    id,
    authProvider: 'clerk',
    authSubject: id,
    accountType: 'REGISTERED' as const,
    email: null,
    emailVerifiedAt: null,
    username: null,
    displayName: null,
    avatarUrl: null,
    role,
    status: 'ACTIVE' as const,
    createdAt: now,
    updatedAt: now,
    lastLoginAt: null,
    deletedAt: null,
  }
}
