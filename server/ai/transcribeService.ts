import 'server-only'

import { getOpenAIClient } from '@/server/ai/client'

export const MOCK_TRANSCRIPT =
  'Walked home slowly tonight. The streetlights came on one by one and I felt calmer than I expected.'

export async function transcribeAudio(file: File): Promise<string> {
  const result = await getOpenAIClient().audio.transcriptions.create({
    model: 'gpt-4o-mini-transcribe',
    file,
  })
  return result.text.trim()
}
