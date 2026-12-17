import { NextResponse } from 'next/server'
import { librarySearchQuerySchema } from '@/features/sanctuary/contracts'
import { userOrResponse } from '@/server/auth/route'
import { searchLibrary } from '@/server/library/search'

export async function GET(request: Request) {
  const user = await userOrResponse()
  if (user instanceof Response) return user

  const parsed = librarySearchQuerySchema.safeParse(
    new URL(request.url).searchParams.get('q') ?? '',
  )
  if (!parsed.success)
    return NextResponse.json({ error: 'Search for 1 to 200 characters.' }, { status: 400 })

  try {
    return NextResponse.json({ results: await searchLibrary(parsed.data) })
  } catch (error) {
    console.error('[library] search failed:', error)
    return NextResponse.json(
      { error: 'The library is resting. Try again shortly.' },
      { status: 503 },
    )
  }
}
