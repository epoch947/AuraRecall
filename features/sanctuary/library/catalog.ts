/**
 * The Coping Library: short, widely taught self-help techniques. Each entry is
 * written for everyday stress and low moods, is not therapy or a diagnosis,
 * and names the public body whose guidance it follows.
 */
export type LibraryTag =
  | 'calm'
  | 'grounding'
  | 'thoughts'
  | 'worry'
  | 'energy'
  | 'sleep'
  | 'self-kindness'
  | 'connection'
  | 'focus'
  | 'anger'
  | 'support'

export interface LibraryEntry {
  slug: string
  title: string
  summary: string
  whenToUse: string
  /** How people describe this moment in their own words; indexed so search matches them. */
  soundsLike: string[]
  steps: string[]
  tags: LibraryTag[]
  minutes: number
  source: { name: string; url: string }
}

const NHS = { name: 'NHS (Every Mind Matters)', url: 'https://www.nhs.uk' }
const MIND = { name: 'Mind', url: 'https://www.mind.org.uk' }
const APA = { name: 'American Psychological Association', url: 'https://www.apa.org' }
const NIMH = { name: 'National Institute of Mental Health', url: 'https://www.nimh.nih.gov' }
const WHO = { name: 'World Health Organization', url: 'https://www.who.int' }
const CDC = { name: 'CDC', url: 'https://www.cdc.gov' }
const SLEEP = { name: 'Sleep Foundation', url: 'https://www.sleepfoundation.org' }
const NEFF = { name: 'Self-Compassion (Kristin Neff)', url: 'https://self-compassion.org' }

export const LIBRARY: LibraryEntry[] = [
  {
    slug: 'box-breathing',
    title: 'Box breathing',
    summary: 'An even, four-sided breath that gives a busy mind something steady to follow.',
    whenToUse: 'Before a hard conversation, when your chest feels tight, or when stress spikes.',
    soundsLike: [
      "My heart is pounding and I can't calm down",
      'I need to steady myself before I walk in',
      "I'm so wound up I can't think straight",
      'I feel panic rising before a big moment',
    ],
    steps: [
      'Breathe in through your nose for a count of four.',
      'Hold gently for four.',
      'Breathe out slowly for four.',
      'Rest for four, then repeat for about two minutes.',
    ],
    tags: ['calm'],
    minutes: 2,
    source: NHS,
  },
  {
    slug: 'longer-exhale',
    title: 'Longer out-breath',
    summary: 'Making the out-breath longer than the in-breath is a simple way to slow down.',
    whenToUse:
      'When you feel wound up and cannot sit still, or before sleep. If dizziness is new or severe, or comes with chest pain or fainting, get medical help first.',
    soundsLike: [
      'My breathing feels fast and shallow',
      "I'm too tense to slow down",
      'I need to calm my body down quickly',
      'I feel dizzy and shaky when anxiety hits',
    ],
    steps: [
      'Breathe in for a count of four.',
      'Breathe out for a count of six, as if through a straw.',
      'Keep your shoulders soft and let your belly rise.',
      'Continue for five to ten breaths.',
    ],
    tags: ['calm', 'sleep'],
    minutes: 2,
    source: NHS,
  },
  {
    slug: 'grounding-5-4-3-2-1',
    title: '5-4-3-2-1 grounding',
    summary: 'Using your senses to bring attention back to the room you are in.',
    whenToUse: 'When thoughts race ahead or you feel far away from the moment.',
    soundsLike: [
      "I feel like I'm spiralling and can't come back",
      'Everything feels unreal and far away',
      "I'm panicking and need to get back into the room",
    ],
    steps: [
      'Notice five things you can see.',
      'Notice four things you can touch.',
      'Notice three things you can hear.',
      'Notice two things you can smell.',
      'Notice one thing you can taste, and take a slow breath.',
    ],
    tags: ['grounding', 'calm'],
    minutes: 3,
    source: MIND,
  },
  {
    slug: 'name-the-feeling',
    title: 'Name the feeling',
    summary: 'Putting a precise word to an emotion can make it feel more manageable.',
    whenToUse: 'When a feeling is loud but blurry: "bad", "off", "too much".',
    soundsLike: [
      "I feel bad but I can't say why",
      "I'm just off today and don't know what it is",
      "There's a big feeling I can't put a name to",
    ],
    steps: [
      'Pause and ask: what am I feeling right now?',
      'Try a more exact word: disappointed, embarrassed, lonely, uneasy, proud.',
      'Notice where you feel it in your body.',
      'Say it plainly to yourself: "I am feeling ___, and that makes sense."',
    ],
    tags: ['thoughts', 'calm'],
    minutes: 2,
    source: APA,
  },
  {
    slug: 'reframe-a-thought',
    title: 'Reframe a thought',
    summary: 'Gently checking a harsh thought and finding a more balanced way to see it.',
    whenToUse: 'When one thought keeps replaying, especially "always", "never" or "should".',
    soundsLike: [
      'I always mess everything up',
      "I'm sure everyone thinks I'm useless",
      'I should be further along by now',
    ],
    steps: [
      'Write the thought down exactly as it sounds.',
      'Ask what evidence supports it and what does not.',
      'Ask what you would say to a friend who had this thought.',
      'Write a fairer version you can partly believe.',
    ],
    tags: ['thoughts'],
    minutes: 5,
    source: APA,
  },
  {
    slug: 'thought-record',
    title: 'Thought record',
    summary: 'A short written record that links a situation, a thought, a feeling and a response.',
    whenToUse: 'When the same kind of situation keeps leaving you feeling low or tense.',
    soundsLike: [
      'My mind jumps straight to the worst conclusion',
      "I keep believing a thought I know isn't fair",
      'I want to untangle why I reacted so strongly',
    ],
    steps: [
      'Note the situation: where, when, who.',
      'Note the automatic thought that showed up.',
      'Rate the feeling from 0 to 100.',
      'Write a balanced alternative thought.',
      'Re-rate the feeling and notice any change.',
    ],
    tags: ['thoughts'],
    minutes: 8,
    source: NHS,
  },
  {
    slug: 'worry-time',
    title: 'Worry time',
    summary: 'Postponing worries to a set, short window so they do not take over the whole day.',
    whenToUse: 'When worries arrive all day long and pull you away from what you are doing.',
    soundsLike: [
      "I can't stop thinking about what might happen",
      'My worries follow me around all day',
      "I'm worrying about things that haven't happened yet",
    ],
    steps: [
      'Choose a 15-minute slot each day, not close to bedtime.',
      'When a worry appears, jot it down and tell yourself it can wait.',
      'In worry time, look at the list: which can you act on?',
      'Plan one small step for those you can; let the rest go for today.',
    ],
    tags: ['worry'],
    minutes: 15,
    source: NHS,
  },
  {
    slug: 'problem-solving-steps',
    title: 'Problem-solving steps',
    summary: 'Turning a worry you can act on into a few concrete options.',
    whenToUse: 'When a practical problem keeps you up, such as a bill, a deadline or a hard email.',
    soundsLike: [
      "I have a real problem and don't know where to start",
      "There are too many options and I'm stuck",
      'I keep going round a decision without making it',
    ],
    steps: [
      'Describe the problem in one sentence.',
      'List every possible option, without judging them yet.',
      'Weigh the pros and cons of the top two or three.',
      'Pick one, and decide the very first step and when.',
      'Afterwards, review how it went.',
    ],
    tags: ['worry', 'focus'],
    minutes: 10,
    source: NHS,
  },
  {
    slug: 'behavioural-activation',
    title: 'Plan one rewarding activity',
    summary: 'Doing small, meaningful things can lift mood even before motivation arrives.',
    whenToUse: 'When everything feels flat and you are waiting to "feel like it".',
    soundsLike: [
      "I've stopped doing the things I used to enjoy",
      "I just lie in bed and can't get going",
      'Nothing feels worth doing lately',
      'I feel numb, like nothing reaches me',
    ],
    steps: [
      'List a few activities that used to give you pleasure or a sense of achievement.',
      'Pick one that takes under 20 minutes.',
      'Schedule it for a specific time today or tomorrow.',
      'Afterwards, note how you felt before and after.',
    ],
    tags: ['energy'],
    minutes: 20,
    source: NHS,
  },
  {
    slug: 'one-tiny-task',
    title: 'One tiny task',
    summary: 'Shrinking a task until it feels almost too easy to skip.',
    whenToUse: 'When a to-do list feels like a wall and you cannot start.',
    soundsLike: [
      'My to-do list is so big I freeze',
      "I can't even start the first thing",
      'Everything feels like too much effort today',
    ],
    steps: [
      'Choose one task that has been hanging over you.',
      'Make the first step tiny: open the file, put on your shoes, write one line.',
      'Set a timer for five minutes.',
      'Stop when it rings if you want to; starting counts.',
    ],
    tags: ['energy', 'focus'],
    minutes: 5,
    source: MIND,
  },
  {
    slug: 'movement-snack',
    title: 'Movement snack',
    summary: 'A few minutes of movement to shift energy and mood.',
    whenToUse: 'After long sitting, when restless, or when your head feels foggy.',
    soundsLike: [
      "I've been sitting all day and feel sluggish",
      'My body feels stiff and restless',
      'I need to shake off a heavy mood',
    ],
    steps: [
      'Stand up and stretch your arms overhead.',
      'Walk briskly for five minutes, indoors or out.',
      'Notice your breathing and the feeling in your legs.',
      'Drink a glass of water when you finish.',
    ],
    tags: ['energy'],
    minutes: 5,
    source: WHO,
  },
  {
    slug: 'nature-break',
    title: 'Nature break',
    summary: 'Spending a little time with greenery, sky or water to reset attention.',
    whenToUse: 'When you feel boxed in or mentally tired.',
    soundsLike: [
      "I've been stuck inside and feel trapped",
      'I need some fresh air and space',
      'My head feels cluttered from screens',
    ],
    steps: [
      'Step outside or sit by a window with a view of sky or plants.',
      'Look for three details you would usually miss.',
      'Let your attention rest on one for a minute.',
      'Notice how your body feels before you go back.',
    ],
    tags: ['calm', 'energy'],
    minutes: 10,
    source: MIND,
  },
  {
    slug: 'progressive-muscle-relaxation',
    title: 'Progressive muscle relaxation',
    summary: 'Tensing and releasing muscle groups to notice and let go of tension.',
    whenToUse: 'When stress shows up in your body: jaw, shoulders, fists.',
    soundsLike: [
      'My shoulders and jaw are always tense',
      'I carry stress in my body',
      "I'm physically wound up and can't relax",
    ],
    steps: [
      'Sit or lie comfortably.',
      'Tense your feet for five seconds, then release for ten.',
      'Move upward: calves, thighs, stomach, hands, arms, shoulders, face.',
      'Finish with three slow breaths and notice the difference.',
    ],
    tags: ['calm', 'sleep'],
    minutes: 10,
    source: NHS,
  },
  {
    slug: 'body-scan',
    title: 'Body scan',
    summary: 'Moving attention slowly through the body without trying to change anything.',
    whenToUse: 'When you feel disconnected, or as part of winding down.',
    soundsLike: [
      "I'm disconnected from my body",
      'I need to wind down and notice how I feel',
      "I'm restless and can't settle",
    ],
    steps: [
      'Close your eyes or lower your gaze.',
      'Bring attention to your toes, then slowly upward.',
      'Notice warmth, pressure, tension or nothing at all.',
      'When your mind wanders, gently return to where you were.',
    ],
    tags: ['calm', 'grounding'],
    minutes: 10,
    source: MIND,
  },
  {
    slug: 'sleep-wind-down',
    title: 'Sleep wind-down',
    summary: 'A short, repeatable routine that tells your body the day is ending.',
    whenToUse: 'When you cannot switch off at night or bedtime keeps drifting later.',
    soundsLike: [
      'I lie in bed with my mind racing',
      "I can't fall asleep however tired I am",
      'My thoughts get loud as soon as the lights go off',
      "My mind won't switch off when I go to bed",
    ],
    steps: [
      'Dim the lights about an hour before bed.',
      'Put screens away 30 to 60 minutes before sleep.',
      'Do something calm: reading, a warm shower, gentle stretches.',
      'If you are awake for a long time, get up and do something quiet until sleepy.',
    ],
    tags: ['sleep'],
    minutes: 30,
    source: SLEEP,
  },
  {
    slug: 'steady-wake-time',
    title: 'Steady wake-up time',
    summary: 'Getting up at the same time every day helps your body clock settle.',
    whenToUse: 'When sleep feels irregular or weekends throw you off.',
    soundsLike: [
      'My sleep is all over the place',
      'I sleep in at weekends and feel worse',
      "I'm tired all the time even after long nights",
    ],
    steps: [
      'Choose a wake time you can keep seven days a week.',
      'Get daylight soon after waking.',
      'Keep naps short and early in the afternoon.',
      'Give it two weeks before judging the result.',
    ],
    tags: ['sleep'],
    minutes: 1,
    source: CDC,
  },
  {
    slug: 'screen-curfew',
    title: 'Screen curfew',
    summary: 'A gentle boundary for phones and feeds before sleep and first thing in the morning.',
    whenToUse: 'When scrolling keeps you up or sets an anxious tone for the day.',
    soundsLike: [
      'I scroll my phone in bed for hours',
      "I can't put my phone down at night",
      "I'm still on screens right before I sleep",
    ],
    steps: [
      'Pick a time each evening when screens go away.',
      'Charge your phone outside the bedroom.',
      'Use an ordinary alarm clock if you can.',
      'Spend the first ten minutes of the morning offline.',
    ],
    tags: ['sleep', 'focus'],
    minutes: 1,
    source: SLEEP,
  },
  {
    slug: 'self-compassion-break',
    title: 'Self-compassion break',
    summary: 'Three short phrases to meet a hard moment with kindness instead of criticism.',
    whenToUse: 'When you are being hard on yourself after a mistake or a setback.',
    soundsLike: [
      'I never feel good enough, whatever I do',
      "I'm so hard on myself all the time",
      "I'm my own harshest critic",
      'I feel like a failure compared to everyone',
      'Nothing I do ever meets my own standards',
    ],
    steps: [
      'Acknowledge it: "This is a moment of difficulty."',
      'Remember you are not alone: "Others feel this way too."',
      'Offer kindness: "May I be kind to myself right now."',
      'If it helps, place a hand on your chest while you say it.',
    ],
    tags: ['self-kindness'],
    minutes: 2,
    source: NEFF,
  },
  {
    slug: 'letter-from-a-friend',
    title: 'Letter from a kind friend',
    summary: 'Writing to yourself in the voice of someone who cares about you.',
    whenToUse: 'When a harsh inner voice keeps repeating the same criticism.',
    soundsLike: [
      "My inner voice keeps telling me I'm not enough",
      "I can't forgive myself for something I did",
      "I talk to myself in a way I'd never talk to a friend",
    ],
    steps: [
      'Think of something you judge yourself for.',
      'Imagine a friend who sees you clearly and kindly.',
      'Write a short letter from them to you.',
      'Read it back slowly, later the same day.',
    ],
    tags: ['self-kindness'],
    minutes: 10,
    source: NEFF,
  },
  {
    slug: 'three-good-things',
    title: 'Three good things',
    summary: 'Noting three things that went well and why, to balance where attention goes.',
    whenToUse: 'At the end of the day, especially after a day that felt mostly hard.',
    soundsLike: [
      'I only notice what went wrong',
      'Every day feels grey and the same',
      'I want to notice the good bits again',
    ],
    steps: [
      'Write down three things that went well today, however small.',
      'For each, add a line on why it happened.',
      'Notice any part you played in it.',
    ],
    tags: ['energy', 'thoughts'],
    minutes: 5,
    source: APA,
  },
  {
    slug: 'values-check',
    title: 'Values check',
    summary: 'Reconnecting with what matters to you, to choose your next step.',
    whenToUse: 'When you feel stuck, pulled in many directions, or unsure why you bother.',
    soundsLike: [
      "I'm busy but it all feels pointless",
      "I don't know what matters to me anymore",
      "I feel like I'm living someone else's life",
    ],
    steps: [
      'Name two or three values: kindness, curiosity, health, craft, family.',
      'Ask which one you want more of this week.',
      'Choose one small action that lives that value.',
      'Put it in your plans, then notice how it felt afterwards.',
    ],
    tags: ['focus', 'energy'],
    minutes: 5,
    source: APA,
  },
  {
    slug: 'reach-out',
    title: 'Reach out to one person',
    summary: 'A small message to someone you trust can ease the weight of a hard day.',
    whenToUse: 'When you notice yourself withdrawing or feeling alone with something.',
    soundsLike: [
      'I feel lonely and cut off from people',
      "I've pulled away from my friends lately",
      "I haven't spoken to anyone properly in days",
      'I feel alone and need someone to talk to',
    ],
    steps: [
      'Think of one person who is usually kind to you.',
      'Send a short, low-pressure message: "Thinking of you, how are things?"',
      'If you want, share one honest line about your day.',
      'Arrange a call or walk if it feels right.',
    ],
    tags: ['connection'],
    minutes: 3,
    source: MIND,
  },
  {
    slug: 'anger-pause',
    title: 'Pause before reacting',
    summary: 'Creating a gap between a strong feeling and what you say or do.',
    whenToUse: 'When irritation or anger is rising and you might say something you regret.',
    soundsLike: [
      "I'm furious and about to say something I'll regret",
      'I lose my temper and regret it later',
      'I can feel rage building in my body',
      "I'm angry and want to lash out",
    ],
    steps: [
      'Stop and take one slow breath.',
      'Step away for a few minutes if you can.',
      'Name what you need underneath the anger.',
      'Come back and say it calmly, using "I" statements.',
    ],
    tags: ['anger', 'calm'],
    minutes: 5,
    source: APA,
  },
  {
    slug: 'when-it-feels-too-much',
    title: 'When it feels like too much',
    summary: 'If you feel unsafe or overwhelmed, you deserve support from a person straight away.',
    whenToUse: 'When distress is intense, or thoughts of harming yourself appear.',
    soundsLike: [
      "I'm completely overwhelmed and can't cope",
      'It all feels like too much right now',
      "I don't feel safe with my own thoughts",
    ],
    steps: [
      'If you are in immediate danger, contact your local emergency number.',
      'Call or message a crisis line; trained people are there to listen.',
      'Tell someone you trust how you are feeling, today.',
      'Stay near other people and put distance between you and anything you could use to hurt yourself.',
      'See the Safe Harbor section in Keep for helplines.',
    ],
    tags: ['support'],
    minutes: 1,
    source: NIMH,
  },
]

export const librarySlugs = () => LIBRARY.map((e) => e.slug)
export const findEntry = (slug: string) => LIBRARY.find((e) => e.slug === slug)

export const TAG_LABELS: Record<LibraryTag, string> = {
  calm: 'Calm',
  grounding: 'Grounding',
  thoughts: 'Thoughts',
  worry: 'Worry',
  energy: 'Energy',
  sleep: 'Sleep',
  'self-kindness': 'Self-kindness',
  connection: 'Connection',
  focus: 'Focus',
  anger: 'Anger',
  support: 'Support',
}
