import 'server-only'

import { AIMessage, HumanMessage, ToolMessage, type BaseMessage } from '@langchain/core/messages'
import {
  CLIENT_TOOLS,
  type CoachAnswer,
  type CoachMessage,
  type CoachRequest,
  type CoachResponse,
  type CoachToolCall,
} from '@/features/sanctuary/coach/contract'
import { detectCrisisLanguage } from '@/features/sanctuary/lib/safety'
import type { UserRecord } from '@/server/db/models'
import { consumeFeature, refundFeature, type ConsumeResult } from '@/server/billing/entitlements'
import { buildCoachGraph } from '@/server/agent/coachGraph'
import { signContinuation, verifyContinuation } from '@/server/agent/continuation'
import { getCoachModel } from '@/server/agent/model'

/** Client tool round trips allowed for one question. */
export const MAX_ROUNDS = 4

export class CoachRequestError extends Error {}
export class CoachUnavailableError extends Error {}

const SAFE_HARBOR_TEXT =
  'It sounds like things are really heavy right now, and you are not alone in this. Please reach out to someone who can help today: if you are in immediate danger, call your local emergency number, or contact a crisis helpline. You can find helplines in Keep → Safe harbor. If you can, tell someone you trust how you are feeling.'

const isClientTool = (name: string) => (CLIENT_TOOLS as readonly string[]).includes(name)
const text = (content: unknown) =>
  typeof content === 'string' ? content : JSON.stringify(content ?? '')

export function toLangChain(messages: CoachMessage[]): BaseMessage[] {
  return messages.map((m) => {
    if (m.role === 'user') return new HumanMessage(m.content)
    if (m.role === 'tool')
      return new ToolMessage({ tool_call_id: m.toolCallId, name: m.name, content: m.content })
    return new AIMessage({
      content: m.content,
      tool_calls: m.toolCalls.map((c) => ({
        id: c.id,
        name: c.name,
        args: c.args,
        type: 'tool_call' as const,
      })),
    })
  })
}

export function fromLangChain(m: BaseMessage): CoachMessage {
  if (m instanceof ToolMessage) {
    return {
      role: 'tool',
      toolCallId: m.tool_call_id,
      name: m.name ?? 'tool',
      content: text(m.content).slice(0, 4000),
    }
  }
  if (m instanceof AIMessage) {
    const toolCalls = (m.tool_calls ?? []).map((c) => ({
      id: c.id ?? '',
      name: c.name,
      args: c.args,
    }))
    return { role: 'assistant', content: text(m.content).slice(0, 4000), toolCalls }
  }
  return { role: 'user', content: text(m.content).slice(0, 1000) }
}

function toolResults(history: BaseMessage[], name: string): Record<string, unknown>[] {
  return history
    .filter((m): m is ToolMessage => m instanceof ToolMessage && m.name === name)
    .flatMap((m) => {
      try {
        return [JSON.parse(text(m.content)) as Record<string, unknown>]
      } catch {
        return []
      }
    })
}

/**
 * Keeps only citations the tools actually returned in this conversation
 * (journal dates, library slugs) and removes any the model made up.
 */
export function postProcessAnswer(raw: string, history: BaseMessage[]): CoachAnswer {
  const dates = new Set(
    toolResults(history, 'search_journal').flatMap((r) =>
      ((r.excerpts as { date?: string }[]) ?? []).map((e) => e.date ?? ''),
    ),
  )
  const slugs = new Set(
    toolResults(history, 'search_library').flatMap((r) =>
      ((r.results as { slug?: string }[]) ?? []).map((e) => e.slug ?? ''),
    ),
  )
  const citedDates: string[] = []
  const citedSlugs: string[] = []
  const cleaned = raw
    .replace(/\[library:([a-z0-9-]+)\]/g, (match, slug: string) => {
      if (!slugs.has(slug)) return ''
      if (!citedSlugs.includes(slug)) citedSlugs.push(slug)
      return match
    })
    .replace(/\[(\d{4}-\d{2}-\d{2})\]/g, (match, date: string) => {
      if (!dates.has(date)) return ''
      if (!citedDates.includes(date)) citedDates.push(date)
      return match
    })
    .replace(/ {2,}/g, ' ')
    .replace(/ ([.,;!?])/g, '$1')
    .trim()
  return { text: cleaned, citations: { dates: citedDates, slugs: citedSlugs } }
}

/** Trailing tool results the client is sending back, and the assistant turn that asked for them. */
function trailingToolResults(messages: CoachMessage[]) {
  const results: Extract<CoachMessage, { role: 'tool' }>[] = []
  let i = messages.length - 1
  for (; i >= 0 && messages[i].role === 'tool'; i--)
    results.unshift(messages[i] as (typeof results)[number])
  const asked = messages[i]
  return { results, asked: asked?.role === 'assistant' ? asked : null }
}

type Charge = Extract<ConsumeResult, { ok: true }>

export type CoachOutcome =
  | { kind: 'quota'; result: Extract<ConsumeResult, { ok: false }> }
  | { kind: 'ok'; response: CoachResponse }

/**
 * One step of a coach conversation. A new question is charged once; the
 * browser's client-tool round trips continue it under a signed token.
 */
export async function runCoach(user: UserRecord, request: CoachRequest): Promise<CoachOutcome> {
  const { messages } = request
  const last = messages.at(-1)!
  let charge: Charge | null = null
  let round = 0

  if (last.role === 'user') {
    if (detectCrisisLanguage(last.content)) {
      return {
        kind: 'ok',
        response: {
          messages: [{ role: 'assistant', content: SAFE_HARBOR_TEXT, toolCalls: [] }],
          pending: [],
          continuation: null,
          answer: { text: SAFE_HARBOR_TEXT, citations: { dates: [], slugs: [] } },
          safety: true,
        },
      }
    }
    const consumed = await consumeFeature(user, 'askArchive')
    if (!consumed.ok) return { kind: 'quota', result: consumed }
    charge = consumed
  } else if (last.role === 'tool') {
    const { results, asked } = trailingToolResults(messages)
    const askedIds = (asked?.toolCalls ?? []).filter((c) => isClientTool(c.name)).map((c) => c.id)
    const resultIds = results.map((r) => r.toolCallId)
    if (
      !asked ||
      askedIds.length !== resultIds.length ||
      askedIds.some((id) => !resultIds.includes(id))
    ) {
      throw new CoachRequestError('Tool results do not match the last request.')
    }
    if (results.some((r) => !isClientTool(r.name)))
      throw new CoachRequestError('Unexpected tool result.')
    const token = request.continuation
      ? verifyContinuation(request.continuation, user.id, resultIds)
      : null
    if (!token) throw new CoachRequestError('Continue from the latest response.')
    round = token.round + 1
    if (round > MAX_ROUNDS)
      throw new CoachRequestError('This question has gone on long enough; ask a new one.')
    charge =
      token.limited && token.periodKey
        ? ({
            ok: true,
            plan: 'FREE',
            used: 0,
            limit: 1,
            resetsAt: null,
            periodKey: token.periodKey,
          } as Charge)
        : null
  } else {
    throw new CoachRequestError('The conversation must end with a question or tool results.')
  }

  const input = toLangChain(messages)
  let output: BaseMessage[]
  try {
    const state = await buildCoachGraph(getCoachModel()).invoke({ messages: input })
    output = state.messages as BaseMessage[]
  } catch (error) {
    console.error('[coach] failed:', error)
    if (charge) await refundFeature(user, 'askArchive', charge)
    throw new CoachUnavailableError('Aura could not answer right now.')
  }

  const produced = output.slice(input.length)
  const final = output.at(-1)
  const pending: CoachToolCall[] =
    final instanceof AIMessage
      ? (final.tool_calls ?? [])
          .filter((c) => isClientTool(c.name))
          .map((c) => ({ id: c.id ?? '', name: c.name, args: c.args }))
      : []

  return {
    kind: 'ok',
    response: {
      messages: produced.map(fromLangChain),
      pending,
      continuation: pending.length
        ? signContinuation({
            userId: user.id,
            pending: pending.map((p) => p.id),
            round,
            periodKey: charge?.periodKey ?? null,
            limited: Boolean(charge && charge.limit !== null),
          })
        : null,
      answer: pending.length ? null : postProcessAnswer(text(final?.content), output),
      safety: false,
    },
  }
}
