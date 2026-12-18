import {GraphQLError} from 'graphql'
import {plaintextToTipTap} from '../../client/shared/tiptap/plaintextToTipTap'
import type {CheckInPhase, NewMeetingPhase} from '../postgres/types/NewMeetingPhase'
import {ICEBREAKER_DECK, type IcebreakerCard, type IcebreakerCardKind} from './icebreakerDeck'

export const toStoredIcebreakerQuestion = (text: string) => JSON.stringify(plaintextToTipTap(text))

// Past meetings saved the question as DraftJS (before Dec 2024) or TipTap JSON, and the list's
// wording and quote marks changed over the years, so match on the words alone
const textOfContent = (node: unknown): string => {
  if (!node || typeof node !== 'object') return ''
  const {text, content, blocks} = node as {text?: unknown; content?: unknown; blocks?: unknown}
  if (typeof text === 'string') return text
  const children = Array.isArray(content) ? content : Array.isArray(blocks) ? blocks : []
  return children.map(textOfContent).join(' ')
}

export const getQuestionText = (storedQuestion: string) => {
  try {
    return textOfContent(JSON.parse(storedQuestion))
  } catch {
    return storedQuestion
  }
}

const toQuestionKey = (storedQuestion: unknown) => {
  if (typeof storedQuestion !== 'string') return ''
  let questionText = storedQuestion
  try {
    questionText = textOfContent(JSON.parse(storedQuestion))
  } catch {
    // a plain string, saved before the question had rich text
  }
  return questionText
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .replace(/[\s?.!]+$/, '')
    .trim()
}

const cardsById = new Map(ICEBREAKER_DECK.map((card) => [card.id, card]))

const cardIdsByQuestionKey = new Map(
  ICEBREAKER_DECK.flatMap((card) =>
    [card.text, ...(card.legacyTexts ?? [])].map((text) => [toQuestionKey(text), card.id] as const)
  )
)

export const getIcebreakerCard = (cardId: string) => cardsById.get(cardId)

export const isSameIcebreakerQuestion = (storedQuestion: string, otherStoredQuestion: string) =>
  toQuestionKey(storedQuestion) === toQuestionKey(otherStoredQuestion)

export const getIcebreakerCardIdForQuestion = (storedQuestion: string | null | undefined) =>
  cardIdsByQuestionKey.get(toQuestionKey(storedQuestion)) ?? null

interface TeamMeeting {
  createdAt: Date
  phases: NewMeetingPhase[]
}

const isCheckInPhase = (phase: NewMeetingPhase): phase is CheckInPhase =>
  phase.phaseType === 'checkin'

// A card counts as played once the Icebreaker ended: the meeting moved past it, or every turn finished
const hasIcebreakerEnded = (phases: NewMeetingPhase[], checkInPhase: CheckInPhase) => {
  const laterPhases = phases.slice(phases.indexOf(checkInPhase) + 1)
  const isPastIcebreaker = laterPhases.some((phase) =>
    phase.stages.some((stage) => !!stage.startAt)
  )
  return isPastIcebreaker || checkInPhase.stages.every((stage) => stage.isComplete)
}

export const getIcebreakerHistory = (teamMeetings: readonly TeamMeeting[]) => {
  const lastPlayedAt = new Map<string, number>()
  let previousCardId: string | null = null
  let previousPlayedAt = 0
  for (const {createdAt, phases} of teamMeetings) {
    const checkInPhase = phases.find(isCheckInPhase)
    if (!checkInPhase || !hasIcebreakerEnded(phases, checkInPhase)) continue
    const cardId =
      checkInPhase.icebreakerCardId ?? getIcebreakerCardIdForQuestion(checkInPhase.checkInQuestion)
    if (!cardId) continue
    const playedAt = new Date(createdAt).getTime()
    lastPlayedAt.set(cardId, Math.max(lastPlayedAt.get(cardId) ?? 0, playedAt))
    if (playedAt > previousPlayedAt) {
      previousCardId = cardId
      previousPlayedAt = playedAt
    }
  }
  return {
    lastPlayedAt,
    previousKind: previousCardId ? (getIcebreakerCard(previousCardId)?.kind ?? null) : null
  }
}

// every question the team answered, newest first, whether a card, typed or written by AI
export const getAnsweredIcebreakerQuestions = (teamMeetings: readonly TeamMeeting[]) => {
  const questionsByKey = new Map<string, string>()
  const newestFirst = [...teamMeetings].sort(
    (meeting, otherMeeting) =>
      new Date(otherMeeting.createdAt).getTime() - new Date(meeting.createdAt).getTime()
  )
  for (const {phases} of newestFirst) {
    const checkInPhase = phases.find(isCheckInPhase)
    if (!checkInPhase || !hasIcebreakerEnded(phases, checkInPhase)) continue
    const questionKey = toQuestionKey(checkInPhase.checkInQuestion)
    if (!questionKey || questionsByKey.has(questionKey)) continue
    questionsByKey.set(questionKey, getQuestionText(checkInPhase.checkInQuestion))
  }
  return [...questionsByKey.values()]
}

interface DealOptions {
  kinds: readonly IcebreakerCardKind[]
  lastPlayedAt: ReadonlyMap<string, number>
  skippedCardIds?: readonly string[]
  previousKind?: IcebreakerCardKind | null
  random?: () => number
  deck?: readonly IcebreakerCard[]
}

export const dealIcebreakerCard = (options: DealOptions) => {
  const {
    kinds,
    lastPlayedAt,
    skippedCardIds = [],
    previousKind = null,
    random = Math.random,
    deck = ICEBREAKER_DECK
  } = options
  const skippedIds = new Set(skippedCardIds)
  const showableCards = deck.filter((card) => kinds.includes(card.kind))
  const unskippedCards = showableCards.filter((card) => !skippedIds.has(card.id))
  const cardPool = unskippedCards.length > 0 ? unskippedCards : showableCards
  // a kind other than the one played last, but never at the cost of repeating a card while unplayed ones remain
  const preferOtherKind = (cards: readonly IcebreakerCard[]) => {
    if (!previousKind || previousKind === 'question') return cards
    const otherKindCards = cards.filter((card) => card.kind !== previousKind)
    return otherKindCards.length > 0 ? otherKindCards : cards
  }
  const unplayedCards = cardPool.filter((card) => !lastPlayedAt.has(card.id))
  const longestAgoPlayed = (cards: readonly IcebreakerCard[]) => {
    const longestAgoPlayedAt = Math.min(...cards.map((card) => lastPlayedAt.get(card.id)!))
    return cards.filter((card) => lastPlayedAt.get(card.id) === longestAgoPlayedAt)
  }
  const candidateCards =
    unplayedCards.length > 0
      ? preferOtherKind(unplayedCards)
      : longestAgoPlayed(preferOtherKind(cardPool))
  const card = candidateCards[Math.floor(random() * candidateCards.length)]
  if (!card) {
    throw new GraphQLError(`The Icebreaker deck has no ${kinds.join(' or ')} cards`, {
      extensions: {code: 'INTERNAL_SERVER_ERROR'}
    })
  }
  return card
}
