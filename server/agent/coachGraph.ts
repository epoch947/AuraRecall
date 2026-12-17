import 'server-only'

import { END, MessagesAnnotation, START, StateGraph } from '@langchain/langgraph'
import { ToolNode } from '@langchain/langgraph/prebuilt'
import { AIMessage, SystemMessage, type BaseMessage } from '@langchain/core/messages'
import type { BaseChatModel } from '@langchain/core/language_models/chat_models'
import { tool } from '@langchain/core/tools'
import {
  CLIENT_TOOLS,
  TOOL_ARGS,
  TOOL_DESCRIPTIONS,
  type ClientToolName,
} from '@/features/sanctuary/coach/contract'
import { searchLibrary } from '@/server/library/search'

/** Tool calls allowed per question before the coach must answer with what it has. */
export const MAX_TOOL_CALLS = 6
/** Hard ceiling on graph steps, so a misbehaving model can never loop forever. */
export const RECURSION_LIMIT = 24

export const COACH_SYSTEM_PROMPT = `You are Aura, a warm, reflective coach inside a private journal.
You are not a therapist and never diagnose, label conditions or give medical advice.
Ground what you say in tools: use search_journal for the person's own words, mood_summary or
find_triggers for patterns, and search_library for techniques. Never invent journal content.
Cite journal passages exactly as [YYYY-MM-DD] and techniques as [library:slug], only for items
a tool returned. You may suggest one small weekly intention with propose_intention.
Answer in under 150 words, in the language the person writes in, and end with one gentle question.`

const FINAL_NOTE = 'You have used your tools for this question. Answer now with what you have.'

const isClient = (name: string): name is ClientToolName =>
  (CLIENT_TOOLS as readonly string[]).includes(name)

/** Tool calls made since the person last spoke. */
export function toolCallsThisQuestion(messages: BaseMessage[]): number {
  let count = 0
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i]
    if (m.getType() === 'human') break
    if (m instanceof AIMessage) count += m.tool_calls?.length ?? 0
  }
  return count
}

const lastAi = (messages: BaseMessage[]) => {
  const last = messages.at(-1)
  return last instanceof AIMessage ? last : null
}

export type LibrarySearch = typeof searchLibrary

/**
 * A ReAct loop: the agent node reasons and calls tools; server tools (library
 * search) run in the graph; a client tool call (anything that reads the
 * private journal) ends the run so the browser can execute it locally and
 * resume the conversation with only the result.
 */
export function buildCoachGraph(model: BaseChatModel, search: LibrarySearch = searchLibrary) {
  const searchTool = tool(
    async ({ query }) => {
      const results = await search(query, 3)
      return JSON.stringify({
        results: results.map(({ slug, title, excerpt, source }) => ({
          slug,
          title,
          excerpt,
          source,
        })),
      })
    },
    {
      name: 'search_library',
      description: TOOL_DESCRIPTIONS.search_library,
      schema: TOOL_ARGS.search_library,
    },
  )
  const clientTools = CLIENT_TOOLS.map((name) =>
    tool(
      async () => {
        throw new Error(`${name} runs in the browser`)
      },
      { name, description: TOOL_DESCRIPTIONS[name], schema: TOOL_ARGS[name] },
    ),
  )
  const allTools = [searchTool, ...clientTools]
  if (!model.bindTools) throw new Error('The coach model must support tool calling')
  const withTools = model.bindTools(allTools)
  const answerOnly = model.bindTools(allTools, { tool_choice: 'none' })
  const serverTools = new ToolNode([searchTool])

  const agent = async (state: typeof MessagesAnnotation.State) => {
    const spent = toolCallsThisQuestion(state.messages) >= MAX_TOOL_CALLS
    const prompt = [
      new SystemMessage(spent ? `${COACH_SYSTEM_PROMPT}\n${FINAL_NOTE}` : COACH_SYSTEM_PROMPT),
      ...state.messages,
    ]
    return { messages: [await (spent ? answerOnly : withTools).invoke(prompt)] }
  }

  /** Runs only the server-side calls of the last turn; client calls wait for the browser. */
  const runServerTools = async (state: typeof MessagesAnnotation.State) => {
    const calls = (lastAi(state.messages)?.tool_calls ?? []).filter((c) => !isClient(c.name))
    const out = await serverTools.invoke({
      messages: [new AIMessage({ content: '', tool_calls: calls })],
    })
    return { messages: out.messages as BaseMessage[] }
  }

  const afterAgent = (state: typeof MessagesAnnotation.State) => {
    const calls = lastAi(state.messages)?.tool_calls ?? []
    if (!calls.length) return END
    return calls.some((c) => !isClient(c.name)) ? 'server_tools' : END
  }

  const afterServerTools = (state: typeof MessagesAnnotation.State) => {
    // Walk back to the AI turn that asked; if it also asked for client tools, hand over.
    for (let i = state.messages.length - 1; i >= 0; i--) {
      const m = state.messages[i]
      if (m instanceof AIMessage)
        return (m.tool_calls ?? []).some((c) => isClient(c.name)) ? END : 'agent'
    }
    return 'agent'
  }

  return new StateGraph(MessagesAnnotation)
    .addNode('agent', agent)
    .addNode('server_tools', runServerTools)
    .addEdge(START, 'agent')
    .addConditionalEdges('agent', afterAgent, ['server_tools', END])
    .addConditionalEdges('server_tools', afterServerTools, ['agent', END])
    .compile()
    .withConfig({ recursionLimit: RECURSION_LIMIT })
}
