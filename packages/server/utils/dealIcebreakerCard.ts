import {GraphQLError} from 'graphql'
import {plaintextToTipTap} from '../../client/shared/tiptap/plaintextToTipTap'
import type {IcebreakerCard, IcebreakerCardKind} from '../postgres/types'
import type {CheckInPhase, NewMeetingPhase} from '../postgres/types/NewMeetingPhase'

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

const normalizeQuestion = (text: string) =>
  text
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .replace(/[\s?.!]+$/, '')
    .trim()

const toQuestionKey = (storedQuestion: unknown) =>
  typeof storedQuestion === 'string' ? normalizeQuestion(getQuestionText(storedQuestion)) : ''

export const isSameIcebreakerQuestion = (storedQuestion: string, otherStoredQuestion: string) =>
  toQuestionKey(storedQuestion) === toQuestionKey(otherStoredQuestion)

export const indexIcebreakerQuestions = (deck: readonly IcebreakerCard[]) => {
  const ids = new Map<string, string>()
  for (const {id, text, legacyTexts} of deck) {
    ids.set(normalizeQuestion(text), id)
    for (const alias of legacyTexts) ids.set(normalizeQuestion(alias), id)
  }
  return (question: string | null | undefined) => ids.get(toQuestionKey(question))
}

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

export const getIcebreakerHistory = (
  teamMeetings: readonly TeamMeeting[],
  deck: readonly IcebreakerCard[]
) => {
  const getCardId = indexIcebreakerQuestions(deck)
  const lastPlayedAt = new Map<string, number>()
  let previousCardId: string | null = null
  let previousPlayedAt = 0
  for (const {createdAt, phases} of teamMeetings) {
    const checkInPhase = phases.find(isCheckInPhase)
    if (!checkInPhase || !hasIcebreakerEnded(phases, checkInPhase)) continue
    // Only older meetings lack this field. Explicit null means a custom question.
    const {icebreakerCardId: cardId = getCardId(checkInPhase.checkInQuestion)} = checkInPhase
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
    previousKind: deck.find(({id}) => id === previousCardId)?.kind ?? null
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
    if (typeof checkInPhase.checkInQuestion !== 'string') continue
    const question = getQuestionText(checkInPhase.checkInQuestion)
    const questionKey = normalizeQuestion(question)
    if (!questionKey || questionsByKey.has(questionKey)) continue
    questionsByKey.set(questionKey, question)
  }
  return [...questionsByKey.values()]
}

interface DealOptions {
  kinds: readonly IcebreakerCardKind[]
  lastPlayedAt: ReadonlyMap<string, number>
  skippedCardIds?: readonly string[]
  previousKind?: IcebreakerCardKind | null
  random?: () => number
  deck: readonly IcebreakerCard[]
}

export const dealIcebreakerCard = (options: DealOptions) => {
  const {
    kinds,
    lastPlayedAt,
    skippedCardIds = [],
    previousKind = null,
    random = Math.random,
    deck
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
