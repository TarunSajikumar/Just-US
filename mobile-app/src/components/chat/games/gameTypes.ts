import AsyncStorage from '@react-native-async-storage/async-storage';

export type GameTab =
  | 'menu'
  | 'truth_dare'
  | 'story_builder'
  | 'guess_drawing'
  | 'tictactoe'
  | 'quiz';

export interface DrawingPoint {
  x: number;
  y: number;
}

export interface DrawingStroke {
  id: string;
  points: DrawingPoint[];
  color: string;
  width: number;
}

export type TruthOrDareCategory = 'mix' | 'silly' | 'playful' | 'sweet';

export interface TruthOrDareRound {
  roundId: string;
  mode: 'Truth' | 'Dare' | 'Spin';
  category: TruthOrDareCategory;
  prompt: string;
  askedBy: string;
  askedByName: string;
  reply?: string;
  answeredBy?: string;
  answeredByName?: string;
  status: 'waiting_choice' | 'waiting_reply' | 'completed';
  updatedAt: string;
}

export interface StorySentence {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: string;
}

export type StoryGenre = 'Freestyle' | 'Comedy' | 'Rom-Com' | 'Mystery' | 'Sci-Fi' | 'Fantasy';

export interface StoryBuilderSession {
  storyId: string;
  genre: StoryGenre;
  sentences: StorySentence[];
  turnUserId: string;
  startedBy: string;
  targetSentences: number | null; // null = open-ended
  status: 'playing' | 'finished';
  updatedAt: string;
}

export interface GuessDrawingRound {
  roundId: string;
  creatorId: string;
  creatorName: string;
  recreatorId: string;
  recreatorName?: string;
  description: string;
  secretTitle?: string;
  originalStrokes: DrawingStroke[];
  recreatedStrokes?: DrawingStroke[];
  status: 'waiting_recreation' | 'revealed';
  reactionTag?: string;
  updatedAt: string;
}

export type ChatGameData =
  | {
      game: 'truth_dare';
      phase: 'choice' | 'ask' | 'answer';
      roundId: string;
      mode: 'Truth' | 'Dare' | 'Spin';
      category?: TruthOrDareCategory;
      prompt?: string;
      reply?: string;
      actorId: string;
      actorName: string;
    }
  | {
      game: 'story_builder';
      phase: 'started' | 'turn' | 'finished';
      storyId: string;
      genre: StoryGenre;
      latestSentence: string;
      sentenceNumber: number;
      sentences: StorySentence[];
      turnUserId: string;
      targetSentences: number | null;
      authorName: string;
    }
  | {
      game: 'guess_drawing';
      phase: 'challenge' | 'revealed' | 'reaction';
      roundId: string;
      creatorId: string;
      creatorName: string;
      recreatorId: string;
      recreatorName?: string;
      description: string;
      secretTitle?: string;
      originalStrokes: DrawingStroke[];
      recreatedStrokes?: DrawingStroke[];
      reactionTag?: string;
    };

export interface GameLaunchContext {
  tab: GameTab;
  gameData?: ChatGameData;
}

// ─── Light & Fun Truth or Dare Prompts ────────────────────────────────────────

export interface LightPromptItem {
  text: string;
  category: Exclude<TruthOrDareCategory, 'mix'>;
}

export const LIGHT_TRUTH_PROMPTS: LightPromptItem[] = [
  { text: "What's the weirdest food combination you secretly enjoy?", category: 'silly' },
  { text: 'Which song on your playlist would you be slightly embarrassed to blast out loud?', category: 'silly' },
  { text: 'If you had to eat only one snack for an entire month, what would it be?', category: 'silly' },
  { text: "What's a totally useless talent you're weirdly proud of?", category: 'silly' },
  { text: 'What cartoon character or animal is basically the animated version of you?', category: 'silly' },
  { text: "What's the funniest misunderstanding you've ever gotten yourself into?", category: 'silly' },
  { text: 'If we started a cheesy band together, what would our band name be?', category: 'playful' },
  { text: 'What would be the title of an autobiography about your week so far?', category: 'playful' },
  { text: 'If you could teleport us anywhere for just 3 hours today, where are we going?', category: 'playful' },
  { text: 'Which movie or TV duo reminds you the most of us?', category: 'playful' },
  { text: 'What trend or hobby do you low-key want to try together sometime?', category: 'playful' },
  { text: 'What small thing do I do that always makes you grin?', category: 'sweet' },
  { text: 'What tiny everyday memory of us still makes you smile randomly?', category: 'sweet' },
  { text: 'What is your favorite inside joke we share?', category: 'sweet' },
  { text: 'What snack or drink should I always surprise you with?', category: 'sweet' },
];

export const LIGHT_DARE_PROMPTS: LightPromptItem[] = [
  { text: 'Send a 5-second voice note doing your best dramatic movie trailer voice!', category: 'silly' },
  { text: 'Describe your whole day right now using ONLY 5 emojis!', category: 'silly' },
  { text: 'Send a selfie making your funniest goofy face!', category: 'silly' },
  { text: 'Type a hype pep-talk for me using ALL CAPS and zero punctuation!', category: 'silly' },
  { text: 'Record a 5-second humming clip of whatever song is stuck in your head!', category: 'silly' },
  { text: 'Invent a funny superhero name and superpower for me right now!', category: 'playful' },
  { text: 'Pitch a hilarious $10 mini-date idea in two sentences!', category: 'playful' },
  { text: 'Reply to this dare using only a song lyric or movie quote!', category: 'playful' },
  { text: 'Send the most random harmless emoji combo you can create in 3 seconds!', category: 'playful' },
  { text: 'Give me 3 rapid-fire compliments in a single message!', category: 'sweet' },
  { text: 'Invent a ridiculous secret handshake name for the two of us!', category: 'sweet' },
  { text: 'Tell me one fun thing you are excited to do together next!', category: 'sweet' },
  { text: 'Send a voice note saying "Plot twist, you are awesome" in a fancy accent!', category: 'sweet' },
];

// ─── Story Builder Starters ───────────────────────────────────────────────────

export const STORY_GENRES: { id: StoryGenre; emoji: string; label: string }[] = [
  { id: 'Freestyle', emoji: '✨', label: 'Freestyle' },
  { id: 'Comedy', emoji: '😂', label: 'Comedy' },
  { id: 'Rom-Com', emoji: '💘', label: 'Rom-Com' },
  { id: 'Mystery', emoji: '🕵️', label: 'Mystery' },
  { id: 'Sci-Fi', emoji: '🚀', label: 'Sci-Fi' },
  { id: 'Fantasy', emoji: '🧙', label: 'Fantasy' },
];

export const STORY_STARTERS: Record<StoryGenre, string[]> = {
  Freestyle: [
    'At 2:14 AM, our refrigerator politely cleared its throat and asked for a vacation.',
    'We opened the mystery package on the porch and found a tiny golden map inside.',
    'Everything seemed completely normal until the pigeon handed me a tiny business card.',
  ],
  Comedy: [
    'Trying to look cool at the café, I confidently tried to drink out of the napkin holder.',
    'Our plan to bake a simple mug cake somehow summoned the neighborhood fire marshal.',
    'The GPS cheerfully announced, "In 200 feet, abandon dignity and improvise."',
  ],
  'Rom-Com': [
    'We both reached for the last cinnamon roll in the bakery, and neither of us blinked.',
    'My umbrella flipped inside out right in front of the cutest stranger on the train platform.',
    'Our "quick five-minute coffee" accidentally turned into closing down three restaurants.',
  ],
  Mystery: [
    'There were muddy footprints leading straight to the cookie jar—and only one suspect had crumbs.',
    'Every clock in the apartment stopped at 7:42 except the old wristwatch in the drawer.',
    'A postcard arrived with no return address, just the words: "Meet at the Ferris wheel."',
  ],
  'Sci-Fi': [
    'Our smart toaster beamed a tiny hologram onto the kitchen wall announcing first contact.',
    'When we stepped out of the elevator, the lobby had been replaced by a floating moon garden.',
    'My phone buzzed with a text sent from myself—dated thirty years in the future.',
  ],
  Fantasy: [
    'Behind the laundry room door was not a hallway, but a staircase spiraling into a glowing forest.',
    'A sleepy pocket-sized dragon curled up inside my hoodie pocket like it owned the place.',
    'The teacup refused to pour tea until we answered its three ridiculously easy riddles.',
  ],
};

// ─── Guess My Drawing Ideas & Reactions ───────────────────────────────────────

export const DRAWING_IDEAS = [
  'A smiling sun wearing cool sunglasses above a tiny cottage',
  'A grumpy raincloud watering a single happy flower',
  'A cat wearing a crown riding a skateboard',
  'Two stick figures holding hands under a crescent moon',
  'A rocket ship blasting off past a ringed planet',
  'A cozy campfire with marshmallows and pine trees',
  'A giant ice cream cone with a cherry and sprinkles',
  'A tiny sailboat floating on wavy ocean water',
  'An astronaut holding a slice of pizza in space',
  'A steaming coffee mug with little floating hearts',
];

export const DRAWING_REACTION_TAGS = [
  '🎯 Spot On!',
  '😂 Hilarious!',
  '🎨 Masterpiece!',
  '💕 Close Enough!',
];

// ─── Drawing & Storage Helpers ────────────────────────────────────────────────

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export const compactDrawingStrokes = (strokes: DrawingStroke[], maxTotalPoints = 2200): DrawingStroke[] => {
  const result: DrawingStroke[] = [];
  let pointBudget = maxTotalPoints;

  for (const stroke of strokes) {
    if (!stroke.points || stroke.points.length === 0 || pointBudget <= 0) continue;
    const step = stroke.points.length > pointBudget ? Math.ceil(stroke.points.length / pointBudget) : 1;
    const compactPoints: DrawingPoint[] = [];
    for (let i = 0; i < stroke.points.length; i += step) {
      const pt = stroke.points[i];
      compactPoints.push({
        x: Math.round(clamp01(pt.x) * 1000) / 1000,
        y: Math.round(clamp01(pt.y) * 1000) / 1000,
      });
    }
    const last = stroke.points[stroke.points.length - 1];
    const lastCompact = compactPoints[compactPoints.length - 1];
    const rx = Math.round(clamp01(last.x) * 1000) / 1000;
    const ry = Math.round(clamp01(last.y) * 1000) / 1000;
    if (!lastCompact || lastCompact.x !== rx || lastCompact.y !== ry) {
      compactPoints.push({ x: rx, y: ry });
    }
    pointBudget -= compactPoints.length;
    result.push({
      id: stroke.id,
      color: stroke.color,
      width: stroke.width,
      points: compactPoints,
    });
  }
  return result;
};

export const buildDrawingSvgPath = (points: DrawingPoint[], size = 1000): string => {
  if (!points || points.length === 0) return '';
  if (points.length === 1) {
    const x = (points[0].x * size).toFixed(1);
    const y = (points[0].y * size).toFixed(1);
    return `M ${x} ${y} L ${(Number(x) + 0.8).toFixed(1)} ${y}`;
  }
  return points
    .map(
      (pt, idx) =>
        `${idx === 0 ? 'M' : 'L'} ${(pt.x * size).toFixed(1)} ${(pt.y * size).toFixed(1)}`
    )
    .join(' ');
};

export const createGameId = (prefix: string) =>
  `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

export interface PersistedChatGamesState {
  truthOrDare?: TruthOrDareRound | null;
  truthOrDareStats?: { truths: number; dares: number };
  storySession?: StoryBuilderSession | null;
  guessDrawingRound?: GuessDrawingRound | null;
}

const getStorageKey = (userId: string, partnerId: string) => {
  const pair = [String(userId || 'me'), String(partnerId || 'partner')].sort().join('_');
  return `justus_chat_games_v1_${pair}`;
};

export const loadPersistedGamesState = async (
  userId: string,
  partnerId: string
): Promise<PersistedChatGamesState | null> => {
  try {
    const raw = await AsyncStorage.getItem(getStorageKey(userId, partnerId));
    if (!raw) return null;
    return JSON.parse(raw) as PersistedChatGamesState;
  } catch {
    return null;
  }
};

export const savePersistedGamesState = async (
  userId: string,
  partnerId: string,
  patch: Partial<PersistedChatGamesState>
): Promise<void> => {
  try {
    const key = getStorageKey(userId, partnerId);
    const existingRaw = await AsyncStorage.getItem(key);
    const existing: PersistedChatGamesState = existingRaw ? JSON.parse(existingRaw) : {};
    const next = { ...existing, ...patch };
    await AsyncStorage.setItem(key, JSON.stringify(next));
  } catch {
    // Non-fatal local cache failure
  }
};
