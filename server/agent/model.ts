import 'server-only'

import type { BaseChatModel } from '@langchain/core/language_models/chat_models'
import { ChatOpenAI } from '@langchain/openai'
import { MockCoachModel } from '@/server/agent/mockModel'

let testModel: BaseChatModel | null = null

/** Tests swap in a scripted model; pass null to restore the default. */
export function setCoachModelForTests(model: BaseChatModel | null) {
  testModel = model
}

/** gpt-4o-mini in production; a deterministic mock without a key or with USE_MOCK_API. */
export function getCoachModel(): BaseChatModel {
  if (testModel) return testModel
  if (process.env.USE_MOCK_API === 'true' || !process.env.OPENAI_API_KEY)
    return new MockCoachModel()
  return new ChatOpenAI({
    model: 'gpt-4o-mini',
    temperature: 0.4,
    apiKey: process.env.OPENAI_API_KEY,
    maxRetries: 1,
    timeout: 25_000,
  })
}
