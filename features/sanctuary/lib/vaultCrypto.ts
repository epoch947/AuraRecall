/**
 * End-to-end encryption for the cloud vault. The passphrase never leaves the
 * device: PBKDF2-SHA256 derives an AES-256-GCM key, and only ciphertext is uploaded.
 */
export const VAULT_FORMAT_VERSION = 1
const ITERATIONS = 600_000

export interface VaultEnvelope {
  ciphertext: string
  iv: string
  salt: string
  formatVersion: number
}

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(binary)
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

async function deriveKey(passphrase: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function sealVault(data: unknown, passphrase: string): Promise<VaultEnvelope> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveKey(passphrase, salt)
  const plaintext = new TextEncoder().encode(JSON.stringify(data))
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext),
  )
  return {
    ciphertext: toBase64(ciphertext),
    iv: toBase64(iv),
    salt: toBase64(salt),
    formatVersion: VAULT_FORMAT_VERSION,
  }
}

export class VaultPassphraseError extends Error {
  constructor() {
    super('That passphrase does not open this vault.')
    this.name = 'VaultPassphraseError'
  }
}

export async function openVault<T = unknown>(
  envelope: VaultEnvelope,
  passphrase: string,
): Promise<T> {
  const key = await deriveKey(passphrase, fromBase64(envelope.salt))
  try {
    const plaintext = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(envelope.iv) },
      key,
      fromBase64(envelope.ciphertext),
    )
    return JSON.parse(new TextDecoder().decode(plaintext)) as T
  } catch {
    throw new VaultPassphraseError()
  }
}
