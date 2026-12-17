# AuraRecall: AI roadmap (Coach, Library and three habit features)

## 1. Business analysis

**What the business needs now.** AuraRecall has a daily ritual, a free tier and Aura+ ($5.99/mo). The levers that move revenue for a journaling app are:

| Lever                  | Current gap                                                                     | What moves it                                                              |
| ---------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Week-2 retention       | After the novelty of the echo, there is no reason to come back mid-week         | A lightweight weekly commitment loop with daily check-ins                  |
| Free → Plus conversion | The AI companion answers once, with no actions and no grounding                 | An agent that _does_ things (finds patterns, proposes intentions)          |
| Differentiation        | Generic chatbots can "talk about feelings"                                      | Answers grounded in _your_ journal and in vetted techniques                |
| Trust and safety       | Free-text LLM advice on mental health is risky                                  | Retrieval from a curated library, citations, crisis gate first             |
| AI cost                | Every question is a large prompt                                                | Small model, tool calls that fetch only what is needed, quotas             |
| B2B2C                  | People in therapy already journal, but nothing helps them bring it to a session | A printable session-prep summary (a reason for therapists to recommend it) |

**Constraints that shape every feature**

- Journal text stays on the device. Nothing may move raw entries to the server in bulk.
- AuraRecall is a journal, not therapy. Crisis language bypasses the model entirely and shows human help.
- Paid features must have a visible free taste (existing pattern), and quotas are metered atomically on the server.

## 2. The five features

| #   | Feature                                | Business goal                      | Free                   | Aura+              |
| --- | -------------------------------------- | ---------------------------------- | ---------------------- | ------------------ |
| A1  | **Coping Library** (RAG)               | Trust, SEO-able content, grounding | Browse and search      | Personalised picks |
| A2  | **Reflective Coach** (LangGraph ReAct) | Conversion, differentiation        | 3 questions (lifetime) | 200 / month        |
| A3  | **Trigger Finder**                     | "Aha" insight that sells Plus      | Top pattern only       | All patterns       |
| A4  | **Weekly Intentions**                  | Week-2 retention, daily return     | ✓                      | ✓                  |
| A5  | **Session Prep**                       | B2B2C referrals from therapists    | Preview                | Full printable     |

### A1: Coping Library (RAG)

- **What it is**: a curated library of about 24 evidence-informed techniques. Examples: box breathing, 5-4-3-2-1 grounding, cognitive reframing, behavioural activation, worry time, sleep wind-down, self-compassion break and values check.
- **How each technique is written**: steps, when to use it, and a source (NHS, NIMH, APA and similar).
- **Storage and retrieval**:
  - Each technique is split into chunks and embedded with `text-embedding-3-small` into pgvector.
  - Search is **hybrid**: vector similarity plus Postgres full-text, merged with reciprocal rank fusion.
  - Why hybrid: exact terms like "panic" or "insomnia" are matched by full-text, while paraphrases like "can't switch off at night" are matched by vectors.
- **UI**: a new Sanctuary "Library" tab with search and technique cards. The Coach cites these by id.

### A2: Reflective Coach (LangGraph ReAct)

This replaces the one-shot companion with a ReAct agent: a `StateGraph` over `MessagesAnnotation`, with an agent node, server tools and the client-tool handoff.

**Server tool**

- `search_library(query)`: RAG over the Coping Library.

**Client tools** (the graph pauses, the browser runs them on local data and returns only results)

- `search_journal(query, limit)`: the existing local BM25 search; returns at most 6 short excerpts with dates.
- `mood_summary(weeks)`: mood family shares, the weekly rhythm and the streak.
- `find_triggers()`: the Trigger Finder output (A3).
- `propose_intention(text)`: shows an accept/decline card. It never writes without the user's tap.

**Guardrails**

- Crisis gate before the model runs (`detectCrisisLanguage`).
- A recursion limit and at most 6 tool calls per question.
- A system prompt that forbids diagnosis.
- Answers cite journal dates and library ids. Citations to unknown ids are stripped.

**Metering**: the existing `askArchive` quota, consumed once per question (not per tool round-trip) and refunded on failure.

**Mock mode**: a deterministic scripted model, used when `USE_MOCK_API` is on or there's no key, so the flow is testable and demoable.

### A3: Trigger Finder

Local statistics, with no AI:

- Each entry gets a mood family from its colour: heavy and restless count as hard days; calm and warm count as light days.
- For every theme word or bigram that appears in at least N entries, compute its **lift** on hard days versus all days. A Laplace-smoothed ratio handles small counts.
- The result reports "Often appears on hard days" and "Often appears on lighter days", with counts, and only once there are at least 10 entries.

Inspired by association-rule mining (support, confidence, lift).

### A4: Weekly Intentions

- Up to 3 intentions per ISO week, each with a daily check-in.
- Completion rate and a "kept intentions" streak.
- The Coach can propose one, and the user decides.
- It lives on the Today tab and is stored locally in the sanctuary store.

### A5: Session Prep

A printable page, `/prep`, for the last 2, 4 or 8 weeks. It shows:

- the mood distribution and rhythm;
- top triggers;
- intention progress;
- entries the user explicitly selects (nothing is included by default);
- "questions I want to bring", which the user writes.

It is generated locally. A clear note says that nothing is shared until the user prints or saves it.

## 3. Architecture

```text
browser ──POST /api/coach {messages}──▶ route: auth → crisis gate → quota (first turn only)
   ▲                                     │
   │   pending client tool calls         ▼
   └──────────── response ◀── LangGraph: agent ⇄ server_tools(search_library) ─┐
        browser runs tool locally,                     client tool call? → END ┘
        posts ToolMessages back (no new quota)
```

- **The model**: `ChatOpenAI` (`gpt-4o-mini`), or a scripted mock.
- **Conversation state**: messages are serialised in the request. The server is stateless and holds no journal data.
- **RAG store**: `aura_library_chunks` (migration 005) holds `embedding vector(1536)`, a generated `tsvector` and `content_hash`. Ingestion (`npm run library:ingest`) is idempotent and skips unchanged chunks.

## 4. Test-first plan

Tests are written before each feature and must fail first.

| Feature | Verification tests                                                                                                                                                                                                                                                                                                      |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1      | Chunking keeps headings and source; ingestion is idempotent (a second run inserts 0 rows); hybrid search ranks the exact-term doc first and a paraphrase via vectors (PGlite with pgvector, deterministic embeddings); route requires auth                                                                              |
| A2      | The graph runs server tools in-loop; it pauses on client tools and resumes with ToolMessages; the recursion and tool budget stop runaway loops; the crisis gate never calls the model; quota is consumed once per question and refunded on error; unknown citations are stripped; malformed message payloads return 400 |
| A3      | Synthetic journal where "deadline" co-occurs with heavy days: it ranks first for hard days; below 10 entries it returns nothing; stopwords and one-off words are excluded; smoothing prevents 1/1 = top                                                                                                                 |
| A4      | 3-per-week limit; check-in is idempotent per day; completion maths; ISO week boundaries (Sunday→Monday); a proposed intention is not saved until accepted                                                                                                                                                               |
| A5      | Range filtering; only selected entries appear; summary maths matches the insights library; print view renders                                                                                                                                                                                                           |
| E2E     | Puppeteer: Library search, a Coach conversation in mock mode with a client tool round-trip, intention accept, Session Prep print, no page errors, no horizontal overflow                                                                                                                                                |

## 5. Public designs we lean on

- `langchain-ai/langgraphjs`: the ReAct agent "from scratch" with `ToolNode` and `toolsCondition`, plus the human-in-the-loop patterns our client-tool handoff mirrors.
- `langchain-ai/agent-chat-ui`: the shape of an agent chat UI (tool-call cards, pending tool state).
- `pgvector/pgvector` and Supabase's hybrid-search guide: HNSW, cosine distance, full-text plus vector fused with reciprocal rank fusion.
- Association-rule "lift" (as in classic market-basket analysis) for Trigger Finder.
