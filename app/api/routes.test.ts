import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestDatabase, testUser } from '@/test/pglite'
import { database, mockPoolModule } from '@/test/mockPool'

vi.mock('@/server/db/pool', () => mockPoolModule())

const session: { user: ReturnType<typeof testUser> | null } = { user: null }
vi.mock('@/server/auth/currentUser', () => ({
  requireCurrentAppUser: async () => {
    const { AuthenticationRequiredError } = await import('@/server/auth/errors')
    if (!session.user) throw new AuthenticationRequiredError()
    return session.user
  },
}))

const generateEcho = vi.fn()
vi.mock('@/server/ai/echoService', async (original) => ({
  ...(await original<typeof import('@/server/ai/echoService')>()),
  generateEcho: (...args: unknown[]) => generateEcho(...args),
}))

const echoRoute = await import('./generate-echo/route')
const companionRoute = await import('./companion/route')
const transcribeRoute = await import('./transcribe/route')
const vaultRoute = await import('./vault/route')
const kindredRoute = await import('./kindred/route')
const patternRoute = await import('./generate-pattern/route')
const { upsertSubscription } = await import('@/server/db/repositories/billingRepository')

beforeAll(async () => {
  database.current = await createTestDatabase()
})
afterAll(() => database.current?.close())

async function signIn(plan: 'FREE' | 'PLUS' = 'FREE') {
  const id = await database.current!.createUser()
  if (plan === 'PLUS') {
    await upsertSubscription({
      userId: id,
      plan: 'PLUS',
      status: 'active',
      provider: 'mock',
      providerCustomerId: null,
      providerSubscriptionId: null,
      currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000),
      cancelAtPeriodEnd: false,
    })
  }
  session.user = testUser(id)
  return id
}

const json = (body: unknown, method = 'POST') =>
  new Request('http://test.local/api', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

const entry = { moodText: 'A long grey day, but the tea was warm.', weather: 'Rain · 9°C' }

beforeEach(() => {
  vi.unstubAllEnvs()
  vi.stubEnv('MOCK_API_DELAY_MS', '0')
  generateEcho.mockReset()
})

describe('authentication', () => {
  it('rejects anonymous calls to metered routes', async () => {
    session.user = null
    expect((await echoRoute.POST(json(entry))).status).toBe(401)
    expect((await vaultRoute.GET()).status).toBe(401)
  })
})

describe('POST /api/generate-echo', () => {
  it('validates before consuming any quota', async () => {
    await signIn()
    vi.stubEnv('USE_MOCK_API', 'true')
    expect((await echoRoute.POST(json({ moodText: 'short', weather: 'x' }))).status).toBe(400)
    const first = await (await echoRoute.POST(json(entry))).json()
    expect(first.visual).toEqual({ included: true, remaining: 2, resetsAt: expect.any(String) })
  })

  it('falls back to a text-only echo once the weekly visuals are used', async () => {
    await signIn()
    vi.stubEnv('USE_MOCK_API', 'true')
    const bodies = []
    for (let i = 0; i < 4; i++) bodies.push(await (await echoRoute.POST(json(entry))).json())
    expect(bodies.map((b) => b.visual.included)).toEqual([true, true, true, false])
    expect(bodies[3].imageUrl).toBeNull()
    expect(bodies[3].insight).toEqual(expect.any(String))
  })

  it('caps daily reflections and refunds both meters when generation fails', async () => {
    await signIn()
    generateEcho.mockRejectedValue(new Error('provider down'))
    for (let i = 0; i < 12; i++) {
      expect((await echoRoute.POST(json(entry))).status).toBe(503)
    }
    expect(generateEcho).toHaveBeenLastCalledWith(expect.anything(), { withImage: true })

    vi.stubEnv('USE_MOCK_API', 'true')
    const statuses = []
    for (let i = 0; i < 11; i++) statuses.push((await echoRoute.POST(json(entry))).status)
    expect(statuses.slice(0, 10).every((s) => s === 200)).toBe(true)
    const refused = await echoRoute.POST(json(entry))
    expect(refused.status).toBe(402)
    expect((await refused.json()).error).toMatchObject({
      code: 'QUOTA_EXCEEDED',
      feature: 'reflection',
    })
  })
})

describe('POST /api/companion', () => {
  const question = {
    question: 'Why do Sundays feel heavy?',
    excerpts: [{ date: '2026-12-13', text: 'Sunday again, the quiet before the week.' }],
  }

  it('gives free writers three answers, then asks for Aura+', async () => {
    await signIn()
    vi.stubEnv('USE_MOCK_API', 'true')
    for (let i = 0; i < 3; i++) {
      const body = await (await companionRoute.POST(json(question))).json()
      expect(body.citedDates).toEqual(['2026-12-13'])
    }
    const refused = await companionRoute.POST(json(question))
    expect(refused.status).toBe(402)
    expect((await refused.json()).error.resetsAt).toBeNull()
  })

  it('rejects oversized context', async () => {
    await signIn('PLUS')
    const excerpts = Array.from({ length: 9 }, () => question.excerpts[0])
    expect((await companionRoute.POST(json({ ...question, excerpts }))).status).toBe(400)
  })
})

describe('POST /api/transcribe', () => {
  const upload = (file: File) => {
    const form = new FormData()
    form.append('audio', file)
    return new Request('http://test.local/api/transcribe', { method: 'POST', body: form })
  }
  const clip = new File([new Uint8Array(2048)], 'clip.webm', { type: 'audio/webm' })

  it('is an Aura+ feature', async () => {
    await signIn()
    const response = await transcribeRoute.POST(upload(clip))
    expect(response.status).toBe(402)
    expect((await response.json()).error.code).toBe('PLUS_REQUIRED')
  })

  it('validates the recording and transcribes for subscribers', async () => {
    await signIn('PLUS')
    vi.stubEnv('USE_MOCK_API', 'true')
    expect(
      (await transcribeRoute.POST(upload(new File(['x'], 'a.txt', { type: 'text/plain' })))).status,
    ).toBe(415)
    const big = new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'big.webm', { type: 'audio/webm' })
    expect((await transcribeRoute.POST(upload(big))).status).toBe(413)
    const ok = await transcribeRoute.POST(upload(clip))
    expect(ok.status).toBe(200)
    expect((await ok.json()).text).toMatch(/streetlights/)
  })
})

describe('/api/vault', () => {
  const upload = {
    ciphertext: btoa('opaque-bytes-only'),
    iv: btoa('123456789012'),
    salt: btoa('1234567890123456'),
    formatVersion: 1,
    entryCount: 3,
  }

  it('lets only Aura+ back up, but anyone restore and delete', async () => {
    const id = await signIn()
    expect((await vaultRoute.PUT(json(upload, 'PUT'))).status).toBe(402)
    expect((await vaultRoute.GET()).status).toBe(404)

    await upsertSubscription({
      userId: id,
      plan: 'PLUS',
      status: 'active',
      provider: 'mock',
      providerCustomerId: null,
      providerSubscriptionId: null,
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
    })
    const saved = await vaultRoute.PUT(json(upload, 'PUT'))
    expect(saved.status).toBe(200)
    expect(await saved.json()).not.toHaveProperty('ciphertext')

    await upsertSubscription({
      userId: id,
      plan: 'FREE',
      status: 'canceled',
      provider: 'mock',
      providerCustomerId: null,
      providerSubscriptionId: null,
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
    })
    const restored = await (await vaultRoute.GET()).json()
    expect(restored).toMatchObject({ ciphertext: upload.ciphertext, entryCount: 3, byteSize: 24 })

    expect((await vaultRoute.DELETE()).status).toBe(204)
    expect((await vaultRoute.GET()).status).toBe(404)
  })

  it('rejects malformed envelopes', async () => {
    await signIn('PLUS')
    expect((await vaultRoute.PUT(json({ ...upload, iv: 'short' }, 'PUT'))).status).toBe(400)
    expect(
      (await vaultRoute.PUT(json({ ...upload, ciphertext: 'not base64!' }, 'PUT'))).status,
    ).toBe(400)
  })
})

describe('GET /api/kindred', () => {
  const vec = (angle: number) =>
    `[${Array.from({ length: 1536 }, (_, i) => (i === 0 ? Math.cos(angle) : i === 1 ? Math.sin(angle) : 0)).join(',')}]`

  async function echo(authorId: string, angle: number, insight: string, minutesAgo = 0) {
    await database.current!.executor.query(
      `INSERT INTO public_echoes (color, insight, weather, embedding, author_id, created_at)
       VALUES ('#aaaaaa', $1, 'Clear', $2::vector, $3::uuid, now() - make_interval(mins => $4))`,
      [insight, vec(angle), authorId, minutesAgo],
    )
  }

  it('returns nothing to match against before the first public echo', async () => {
    await signIn()
    expect(await (await kindredRoute.GET()).json()).toMatchObject({ hasBasis: false, echoes: [] })
  })

  it('ranks other writers by similarity to the latest echo and limits by plan', async () => {
    const others = await Promise.all([1, 2, 3].map(() => database.current!.createUser()))
    await echo(others[0], 0.1, 'very close')
    await echo(others[1], 1.2, 'far away')
    await echo(others[2], 0.5, 'somewhat close')

    const me = await signIn()
    await echo(me, 3.0, 'my old echo', 60)
    await echo(me, 0, 'my latest echo')

    const free = await (await kindredRoute.GET()).json()
    expect(free.echoes.map((e: { insight: string }) => e.insight)).toEqual(['very close'])
    expect(free.echoes[0]).not.toHaveProperty('authorId')

    await upsertSubscription({
      userId: me,
      plan: 'PLUS',
      status: 'active',
      provider: 'mock',
      providerCustomerId: null,
      providerSubscriptionId: null,
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
    })
    const plus = await (await kindredRoute.GET()).json()
    const insights = plus.echoes.map((e: { insight: string }) => e.insight)
    expect(insights.slice(0, 3)).toEqual(['very close', 'somewhat close', 'far away'])
    expect(insights).not.toContain('my old echo')
    expect(plus.echoes[0].similarity).toBeGreaterThan(plus.echoes[1].similarity)
  })
})

describe('POST /api/generate-pattern', () => {
  it('meters the moon report monthly for free writers', async () => {
    await signIn()
    vi.stubEnv('USE_MOCK_API', 'true')
    const body = { echoes: [{ text: 'quiet', color: '#aaa', weather: 'Rain', date: '2026-12-01' }] }
    expect((await patternRoute.POST(json(body))).status).toBe(200)
    expect((await patternRoute.POST(json(body))).status).toBe(402)
  })
})
