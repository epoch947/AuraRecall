import 'server-only'

import { getPool } from '@/server/db/pool'
import { toIsoString, type DatabaseExecutor } from '@/server/db/models'

export interface VaultSnapshot {
  ciphertext: string
  iv: string
  salt: string
  formatVersion: number
  entryCount: number
  byteSize: number
  updatedAt: string
}

interface VaultRow {
  ciphertext: string
  iv: string
  salt: string
  format_version: number
  entry_count: number
  byte_size: number
  updated_at: Date
}

function mapVault(row: VaultRow): VaultSnapshot {
  return {
    ciphertext: row.ciphertext,
    iv: row.iv,
    salt: row.salt,
    formatVersion: row.format_version,
    entryCount: row.entry_count,
    byteSize: row.byte_size,
    updatedAt: toIsoString(row.updated_at),
  }
}

export async function findVault(
  userId: string,
  database: DatabaseExecutor = getPool(),
): Promise<VaultSnapshot | null> {
  const result = await database.query<VaultRow>(
    `
      SELECT ciphertext, iv, salt, format_version, entry_count, byte_size, updated_at
      FROM vault_snapshots
      WHERE user_id = $1::uuid
    `,
    [userId],
  )
  return result.rows[0] ? mapVault(result.rows[0]) : null
}

export async function saveVault(
  userId: string,
  input: Omit<VaultSnapshot, 'updatedAt' | 'byteSize'>,
  database: DatabaseExecutor = getPool(),
): Promise<VaultSnapshot> {
  const result = await database.query<VaultRow>(
    `
      INSERT INTO vault_snapshots (
        user_id, ciphertext, iv, salt, format_version, entry_count, byte_size
      )
      VALUES ($1::uuid, $2, $3, $4, $5, $6, octet_length($2))
      ON CONFLICT (user_id) DO UPDATE
      SET
        ciphertext = EXCLUDED.ciphertext,
        iv = EXCLUDED.iv,
        salt = EXCLUDED.salt,
        format_version = EXCLUDED.format_version,
        entry_count = EXCLUDED.entry_count,
        byte_size = EXCLUDED.byte_size,
        updated_at = now()
      RETURNING ciphertext, iv, salt, format_version, entry_count, byte_size, updated_at
    `,
    [userId, input.ciphertext, input.iv, input.salt, input.formatVersion, input.entryCount],
  )
  return mapVault(result.rows[0])
}

export async function deleteVault(
  userId: string,
  database: DatabaseExecutor = getPool(),
): Promise<boolean> {
  const result = await database.query(`DELETE FROM vault_snapshots WHERE user_id = $1::uuid`, [
    userId,
  ])
  return (result.rowCount ?? 0) > 0
}

export async function deleteVaultByAuthIdentity(
  authProvider: string,
  authSubject: string,
  database: DatabaseExecutor = getPool(),
): Promise<void> {
  await database.query(
    `
      DELETE FROM vault_snapshots
      WHERE user_id = (SELECT id FROM users WHERE auth_provider = $1 AND auth_subject = $2)
    `,
    [authProvider, authSubject],
  )
}
