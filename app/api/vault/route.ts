import { NextResponse } from 'next/server'
import { canUse } from '@/features/billing/plans'
import { vaultUploadSchema } from '@/features/sanctuary/contracts'
import { userOrResponse } from '@/server/auth/route'
import { plusRequiredResponse, resolvePlan } from '@/server/billing/entitlements'
import { deleteVault, findVault, saveVault } from '@/server/db/repositories/vaultRepository'

/** Restoring is always allowed, so a lapsed subscription never locks anyone out of their past. */
export async function GET() {
  const user = await userOrResponse()
  if (user instanceof Response) return user
  const vault = await findVault(user.id)
  return vault
    ? NextResponse.json(vault)
    : NextResponse.json({ error: 'No vault yet' }, { status: 404 })
}

export async function PUT(request: Request) {
  const user = await userOrResponse()
  if (user instanceof Response) return user

  const { plan } = await resolvePlan(user)
  if (!canUse(plan, 'vaultBackup')) return plusRequiredResponse('vaultBackup')

  const parsed = vaultUploadSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid vault' }, { status: 400 })

  const saved = await saveVault(user.id, parsed.data)
  return NextResponse.json({
    formatVersion: saved.formatVersion,
    entryCount: saved.entryCount,
    byteSize: saved.byteSize,
    updatedAt: saved.updatedAt,
  })
}

export async function DELETE() {
  const user = await userOrResponse()
  if (user instanceof Response) return user
  await deleteVault(user.id)
  return new Response(null, { status: 204 })
}
