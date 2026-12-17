import type { EchoRecord } from '@/features/journal/contracts'
import { moodFamily } from '@/features/sanctuary/lib/color'
import { dayKey } from '@/features/sanctuary/lib/days'
import { computeInsights } from '@/features/sanctuary/lib/insights'
import { searchEntries } from '@/features/sanctuary/lib/retrieval'
import { computeStreak } from '@/features/sanctuary/lib/streak'
import { findTriggers } from '@/features/sanctuary/lib/triggers'
import {
  CLIENT_TOOLS,
  MAX_TOOL_RESULT,
  TOOL_ARGS,
  type ClientToolName,
  type CoachToolCall,
} from './contract'

export interface ToolContext {
  echoes: EchoRecord[]
  now: Date
}

export interface ToolOutcome {
  /** What is sent back to the coach: small, bounded, never whole entries. */
  content: string
  /** A suggestion for the person to accept or decline (propose_intention). */
  proposal?: { text: string }
}

const EXCERPT_CHARS = 280

const clip = (text: string, max: number) => {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat
}

const out = (data: unknown): ToolOutcome => {
  const content = JSON.stringify(data)
  return {
    content:
      content.length > MAX_TOOL_RESULT ? JSON.stringify({ error: 'Result too large' }) : content,
  }
}

const isClientTool = (name: string): name is ClientToolName =>
  (CLIENT_TOOLS as readonly string[]).includes(name)

/**
 * Runs a coach tool on this device. This is the privacy boundary: only what
 * these functions return ever leaves the browser.
 */
export function runClientTool(call: CoachToolCall, ctx: ToolContext): ToolOutcome {
  if (!isClientTool(call.name)) return out({ error: `Unknown tool ${call.name}` })
  const parsed = TOOL_ARGS[call.name].safeParse(call.args)
  if (!parsed.success)
    return out({
      error: 'Invalid arguments',
      details: parsed.error.issues.map((i) => i.message).slice(0, 3),
    })

  switch (call.name) {
    case 'search_journal': {
      const { query, limit } = parsed.data as { query: string; limit: number }
      const hits = searchEntries(ctx.echoes, query, limit)
      return out({
        excerpts: hits.map((e) => ({
          date: dayKey(e.createdAt),
          mood: moodFamily(e.semanticColor),
          text: clip(e.originalText, EXCERPT_CHARS),
        })),
      })
    }
    case 'mood_summary': {
      const { weeks } = parsed.data as { weeks: number }
      const since = ctx.now.getTime() - weeks * 7 * 86_400_000
      const recent = ctx.echoes.filter((e) => new Date(e.createdAt).getTime() >= since)
      const insights = computeInsights(recent)
      const streak = computeStreak(
        ctx.echoes.map((e) => e.createdAt),
        { today: ctx.now },
      )
      return out({
        weeks,
        entries: recent.length,
        families: insights.families.map(({ family, share }) => ({
          family,
          share: Number(share.toFixed(3)),
        })),
        dominant: insights.dominant,
        brightestDay: insights.brightestDay,
        streak: { current: streak.current, longest: streak.longest },
      })
    }
    case 'find_triggers': {
      // Only themes and counts, top three per side; never the entries themselves.
      const report = findTriggers(ctx.echoes)
      return out({
        ready: report.ready,
        entries: report.entries,
        hard: report.hard
          .slice(0, 3)
          .map(({ term, count, hardCount }) => ({ term, count, onHardDays: hardCount })),
        light: report.light
          .slice(0, 3)
          .map(({ term, count, hardCount }) => ({ term, count, onLightDays: hardCount })),
      })
    }
    case 'propose_intention': {
      const { text } = parsed.data as { text: string }
      return {
        ...out({ status: 'shown to the person, who decides whether to keep it' }),
        proposal: { text },
      }
    }
  }
}
