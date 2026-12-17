import { AIMessage, ToolMessage, type BaseMessage } from '@langchain/core/messages'
import { BaseChatModel } from '@langchain/core/language_models/chat_models'
import type { ChatResult } from '@langchain/core/outputs'

const parse = (m: ToolMessage | undefined): Record<string, unknown> => {
  try {
    return m ? (JSON.parse(String(m.content)) as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

/**
 * A deterministic stand-in for the LLM (mock mode, demos, tests): it follows
 * the same ReAct path a real model would (library, then journal, then
 * patterns or an intention) and writes a short, grounded answer.
 */
export class MockCoachModel extends BaseChatModel {
  constructor(private answerOnly = false) {
    super({})
  }

  _llmType() {
    return 'aura-mock-coach'
  }

  override bindTools(_tools: unknown[], kwargs?: { tool_choice?: string }) {
    return new MockCoachModel(kwargs?.tool_choice === 'none') as never
  }

  async _generate(messages: BaseMessage[]): Promise<ChatResult> {
    const start = messages.findLastIndex((m) => m.getType() === 'human')
    const question = String(messages[start]?.content ?? '')
    const tools = messages
      .slice(start + 1)
      .filter((m): m is ToolMessage => m instanceof ToolMessage)
    const result = (name: string) => tools.find((t) => t.name === name)
    const nextId = `mock_${messages.length}`
    const call = (name: string, args: Record<string, unknown>) =>
      new AIMessage({ content: '', tool_calls: [{ id: nextId, name, args, type: 'tool_call' }] })

    let message: AIMessage
    if (!this.answerOnly && !result('search_library'))
      message = call('search_library', { query: question.slice(0, 200) })
    else if (!this.answerOnly && !result('search_journal'))
      message = call('search_journal', { query: question.slice(0, 200), limit: 4 })
    else if (
      !this.answerOnly &&
      /pattern|trigger|why|often|keep/i.test(question) &&
      !result('find_triggers')
    )
      message = call('find_triggers', {})
    else if (
      !this.answerOnly &&
      /intention|goal|habit|plan|week|try/i.test(question) &&
      !result('propose_intention')
    )
      message = call('propose_intention', {
        text: 'Take ten quiet minutes for yourself three times this week',
      })
    else message = new AIMessage(this.compose(result))

    return { generations: [{ text: String(message.content), message }] }
  }

  private compose(result: (name: string) => ToolMessage | undefined): string {
    const excerpts =
      (parse(result('search_journal')).excerpts as { date: string; text: string }[] | undefined) ??
      []
    const library =
      (parse(result('search_library')).results as { slug: string; title: string }[] | undefined) ??
      []
    const triggers = (parse(result('find_triggers')).hard as { term: string }[] | undefined) ?? []
    const parts: string[] = []
    if (excerpts[0])
      parts.push(`On [${excerpts[0].date}] you wrote: “${excerpts[0].text.slice(0, 80)}”.`)
    else
      parts.push('I could not find pages about this yet; a few lines tonight would help me see it.')
    if (triggers[0]) parts.push(`“${triggers[0].term}” often shows up on your harder days.`)
    if (library[0])
      parts.push(`Something that may help: ${library[0].title} [library:${library[0].slug}].`)
    parts.push('What would feel like one small, kind next step?')
    return parts.join(' ')
  }
}
