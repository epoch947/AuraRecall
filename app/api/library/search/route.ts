import { NextResponse } from 'next/server'
import { librarySearchQuerySchema } from '@/features/sanctuary/contracts'
import { crisisSearch } from '@/features/sanctuary/library/picks'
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

  // Crisis language gets human help straight away: no ranking, and the words go to no model.
  const crisis = crisisSearch(parsed.data)
  if (crisis)
    return NextResponse.json({
      safety: true,
      results: crisis.map((entry) => ({
        slug: entry.slug,
        title: entry.title,
        heading: 'Overview',
        excerpt: entry.summary,
        source: entry.source.name,
        score: 1,
      })),
    })

  try {
    return NextResponse.json({ results: await searchLibrary(parsed.data), safety: false })
  } catch (error) {
    console.error('[library] search failed:', error)
    return NextResponse.json(
      { error: 'The library is resting. Try again shortly.' },
      { status: 503 },
    )
  }
}
