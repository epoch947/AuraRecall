import 'server-only'

import {
  companionResponseSchema,
  type CompanionRequest,
  type CompanionResponse,
} from '@/features/sanctuary/contracts'
import { getOpenAIClient } from '@/server/ai/client'
import { COMPANION_SYSTEM_PROMPT } from '@/server/ai/prompts'

export function buildCompanionMessage(input: CompanionRequest): string {
  const excerpts = input.excerpts.length
    ? input.excerpts
        .map((e) => `[${e.date}] ${e.text}${e.insight ? `\n(reflection asked: ${e.insight})` : ''}`)
        .join('\n\n')
    : '(no journal excerpts were found)'
  return `Journal excerpts:\n${excerpts}\n\nQuestion: ${input.question}`
}

export function createMockCompanionAnswer(input: CompanionRequest): CompanionResponse {
  const dates = input.excerpts.slice(0, 2).map((e) => e.date)
  return {
    answer: dates.length
      ? `Looking at ${dates.join(' and ')}, a thread appears: you return to what feels unfinished, and you write more softly once you name it. What would it mean to let that be enough for now?`
      : 'I could not find pages that speak to this yet. Write a little about it tonight, and I will have more to hold.',
    citedDates: dates,
  }
}

export async function askCompanion(input: CompanionRequest): Promise<CompanionResponse> {
  const completion = await getOpenAIClient().chat.completions.create({
    model: 'gpt-4o-mini',
    response_format: { type: 'json_object' },
    temperature: 0.6,
    messages: [
      { role: 'system', content: COMPANION_SYSTEM_PROMPT },
      { role: 'user', content: buildCompanionMessage(input) },
    ],
  })
  const parsed = companionResponseSchema.parse(
    JSON.parse(completion.choices[0].message.content ?? '{}'),
  )
  const known = new Set(input.excerpts.map((e) => e.date))
  return { ...parsed, citedDates: parsed.citedDates.filter((d) => known.has(d)) }
}
