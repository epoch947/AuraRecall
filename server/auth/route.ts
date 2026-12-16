import 'server-only'

import type { UserRecord } from '@/server/db/models'
import { requireCurrentAppUser } from '@/server/auth/currentUser'
import { authenticationErrorResponse } from '@/server/auth/errors'

/** Resolves the signed-in app user, or the 401/403 response a route should return. */
export async function userOrResponse(): Promise<UserRecord | Response> {
  try {
    return await requireCurrentAppUser()
  } catch (error) {
    const response = authenticationErrorResponse(error)
    if (response) return response
    throw error
  }
}

export function requestOrigin(request: Request): string {
  return process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin
}
