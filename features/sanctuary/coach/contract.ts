import { z } from 'zod'

/** Tools that run on the server (shared, non-private data). */
export const SERVER_TOOLS = ['search_library'] as const
/** Tools that run in the browser on the local journal; the server only sees their results. */
export const CLIENT_TOOLS = [
  'search_journal',
  'mood_summary',
  'find_triggers',
  'propose_intention',
] as const
export type ClientToolName = (typeof CLIENT_TOOLS)[number]
export type ToolName = (typeof SERVER_TOOLS)[number] | ClientToolName

export const TOOL_ARGS = {
  search_library: z.object({ query: z.string().min(1).max(200) }),
  search_journal: z.object({
    query: z.string().min(1).max(200),
    limit: z.number().int().min(1).max(6).default(4),
  }),
  mood_summary: z.object({ weeks: z.number().int().min(1).max(12).default(4) }),
  find_triggers: z.object({}),
  propose_intention: z.object({ text: z.string().min(3).max(120) }),
} satisfies Record<ToolName, z.ZodTypeAny>

export const TOOL_DESCRIPTIONS: Record<ToolName, string> = {
  search_library:
    'Search the coping library of vetted self-help techniques. Returns titles, slugs and short excerpts.',
  search_journal:
    "Search the person's own journal for passages related to a query. Returns dated short excerpts.",
  mood_summary: 'Summarise mood families, rhythm and streak over the last N weeks of the journal.',
  find_triggers:
    'Find words that tend to appear on harder days versus lighter days in the journal.',
  propose_intention:
    'Suggest one small weekly intention. It is shown to the person, who decides whether to keep it.',
}

/** Exact words shown while a tool runs, so the person can see what the coach is doing. */
export const TOOL_LABELS: Record<ToolName, string> = {
  search_library: 'Looked in the coping library',
  search_journal: 'Read relevant pages of your journal',
  mood_summary: 'Looked at your recent moods',
  find_triggers: 'Looked for patterns behind harder days',
  propose_intention: 'Suggested an intention',
}

export const MAX_TOOL_RESULT = 4000

const toolCallSchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().min(1).max(40),
  args: z.record(z.unknown()).default({}),
})
export type CoachToolCall = z.infer<typeof toolCallSchema>

export const coachMessageSchema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('user'), content: z.string().trim().min(1).max(1000) }),
  z.object({
    role: z.literal('assistant'),
    content: z.string().max(4000),
    toolCalls: z.array(toolCallSchema).max(6).default([]),
  }),
  z.object({
    role: z.literal('tool'),
    toolCallId: z.string().min(1).max(100),
    name: z.string().min(1).max(40),
    content: z.string().max(MAX_TOOL_RESULT),
  }),
])
export type CoachMessage = z.infer<typeof coachMessageSchema>

export const coachRequestSchema = z.object({
  messages: z.array(coachMessageSchema).min(1).max(40),
  continuation: z.string().max(2000).optional(),
})
export type CoachRequest = z.infer<typeof coachRequestSchema>

export const coachAnswerSchema = z.object({
  text: z.string(),
  citations: z.object({ dates: z.array(z.string()), slugs: z.array(z.string()) }),
})
export type CoachAnswer = z.infer<typeof coachAnswerSchema>

export const coachResponseSchema = z.object({
  messages: z.array(coachMessageSchema),
  pending: z.array(toolCallSchema),
  continuation: z.string().nullable(),
  answer: coachAnswerSchema.nullable(),
  safety: z.boolean(),
})
export type CoachResponse = z.infer<typeof coachResponseSchema>
