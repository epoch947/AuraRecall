export interface PromptDeck {
  id: string
  name: string
  tagline: string
  plus: boolean
  prompts: string[]
}

export interface DailyPrompt {
  id: string
  deckId: string
  deckName: string
  text: string
}

export const PROMPT_DECKS: PromptDeck[] = [
  {
    id: 'still-water',
    name: 'Still Water',
    tagline: 'Everyday noticing',
    plus: false,
    prompts: [
      'What did your body know today before your mind caught up?',
      'Which small moment today deserves to be remembered?',
      'What are you carrying that is not yours to carry?',
      'Describe the light in the room you are in right now.',
      'What did you want to say today, but did not?',
      'Where did you feel most like yourself today?',
      'What is asking for your attention, quietly?',
      'Which sound followed you through the day?',
      'What would make tomorrow ten percent softer?',
      'If today were a weather, what would it be — and why?',
      'What did you learn about someone you love today?',
      'What can you set down before you sleep tonight?',
    ],
  },
  {
    id: 'lantern',
    name: 'Lantern',
    tagline: 'Gratitude with depth',
    plus: true,
    prompts: [
      'Name a kindness you received that the giver may not even remember.',
      'What ordinary object made your life easier today?',
      'Who taught you something you used today without thinking?',
      'What part of your body worked hard for you today?',
      'Which past version of you would be relieved by your life now?',
      'What is something you are glad you did not get?',
      'Which place has quietly held you through hard seasons?',
      'Write a thank-you note you will never send.',
    ],
  },
  {
    id: 'shadow',
    name: 'Shadow',
    tagline: 'Meeting the hidden parts',
    plus: true,
    prompts: [
      'What trait in others irritates you most — and where does it live in you?',
      'What emotion are you least allowed to feel? Who taught you that?',
      'When did you last shrink to keep the peace?',
      'What do you envy, and what is that envy pointing toward?',
      'Which story about yourself are you tired of telling?',
      'What would you do if nobody would ever find out?',
      'Which mistake do you keep forgiving others for, but not yourself?',
      'What is the kindest true thing you could say to your shadow?',
    ],
  },
  {
    id: 'dream-ledger',
    name: 'Dream Ledger',
    tagline: 'Night notes and symbols',
    plus: true,
    prompts: [
      'Write down the last dream you remember, even in fragments.',
      'Which place keeps returning in your dreams?',
      'If last night’s dream were a letter, who sent it?',
      'What feeling did you wake up with, before any thought?',
      'Which person appeared in a dream, and what did they want?',
      'Draw the dream in words: colors, temperature, texture.',
      'What would you ask a recurring dream if it could answer?',
      'What did you dream of becoming, long ago, that still glows?',
    ],
  },
  {
    id: 'work-weather',
    name: 'Work Weather',
    tagline: 'Ambition without burnout',
    plus: true,
    prompts: [
      'What drained you at work today, and what refilled you?',
      'Which task did you avoid, and what is it really asking of you?',
      'Where did you feel competent today?',
      'What boundary would protect your best hours?',
      'If you left your job tomorrow, what would you miss?',
      'Which conversation do you keep rehearsing?',
      'What would “enough” look like this week?',
      'Who at work deserves a quiet thank-you?',
    ],
  },
  {
    id: 'reframe',
    name: 'Reframe',
    tagline: 'Gentle thought work',
    plus: true,
    prompts: [
      'Write the thought that hurt most today. Now, what is the evidence for and against it?',
      'What would you tell a friend who had this exact thought?',
      'Is this a fact, a feeling, or a forecast?',
      'What is one other way to read today’s hardest moment?',
      'What is within your control here — and what is not?',
      'What would a 10% better response have looked like?',
      'Which “always” or “never” showed up in your thinking today?',
      'If this worry came true, how would you cope — specifically?',
    ],
  },
  {
    id: 'bonds',
    name: 'Bonds',
    tagline: 'Love, family, friendship',
    plus: true,
    prompts: [
      'Who do you miss right now, and what would you tell them?',
      'Which relationship asks for more of you than you can give?',
      'When did you last feel truly seen?',
      'What pattern from your family do you want to keep — and break?',
      'Who could you reach out to this week, just to say hello?',
      'What do you need from the people closest to you?',
      'Describe a moment of ordinary closeness from this week.',
      'What apology do you owe, or wish you had received?',
    ],
  },
]

function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function availableDecks(premiumUnlocked: boolean): PromptDeck[] {
  return PROMPT_DECKS.filter((deck) => premiumUnlocked || !deck.plus)
}

function flatten(decks: PromptDeck[]): DailyPrompt[] {
  return decks.flatMap((deck) =>
    deck.prompts.map((text, index) => ({
      id: `${deck.id}:${index}`,
      deckId: deck.id,
      deckName: deck.name,
      text,
    })),
  )
}

/** Today's prompt is stable for a given day; `offset` lets the writer draw another. */
export function dailyPrompt(
  day: string,
  {
    premiumUnlocked = false,
    deckId,
    offset = 0,
  }: { premiumUnlocked?: boolean; deckId?: string; offset?: number } = {},
): DailyPrompt {
  const decks = availableDecks(premiumUnlocked).filter((deck) => !deckId || deck.id === deckId)
  const pool = flatten(decks.length > 0 ? decks : availableDecks(false))
  return pool[(hash(day) + offset) % pool.length]
}

export function findPrompt(id: string): DailyPrompt | null {
  return flatten(PROMPT_DECKS).find((prompt) => prompt.id === id) ?? null
}
