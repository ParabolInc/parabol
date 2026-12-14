import type {GraphQLResolveInfo} from 'graphql'
import type {CheckInPhase, CheckInStage} from '../../../../postgres/types/NewMeetingPhase'
import {CHECK_IN_DECK} from '../../../../utils/checkInDeck'
import {getCheckInCard, toStoredCheckInQuestion} from '../../../../utils/dealCheckInCard'
import type {GQLContext} from '../../../graphql'
import updateNewCheckInQuestion from '../updateNewCheckInQuestion'

jest.mock('../../../../utils/publish', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../../../../postgres/getKysely', () => ({
  __esModule: true,
  default: () => ({
    updateTable: () => ({set: () => ({where: () => ({execute: async () => []})})})
  })
}))

const worriedQuestion = 'What’s something you’re worried about?'

const buildStage = (id: string, isComplete = false): CheckInStage => ({
  id,
  phaseType: 'checkin',
  teamMemberId: `${id}Member`,
  isComplete,
  isNavigable: true,
  isNavigableByFacilitator: true,
  viewCount: 0
})

const buildPhase = (fields: Partial<CheckInPhase> = {}): CheckInPhase => ({
  id: 'phase1',
  phaseType: 'checkin',
  stages: [buildStage('stage1')],
  checkInGreeting: {content: 'Hola', language: 'Spanish'},
  checkInQuestion: toStoredCheckInQuestion(worriedQuestion),
  ...fields
})

interface PastMeeting {
  createdAt: Date
  phases: CheckInPhase[]
}

const buildContext = (phase: CheckInPhase, pastMeetings: PastMeeting[] = []) => {
  const loaders: Record<string, unknown> = {
    newMeetings: {
      load: async () => ({
        id: 'meeting1',
        endedAt: null,
        teamId: 'team1',
        phases: [phase]
      })
    },
    completedMeetingsByTeamId: {load: async () => pastMeetings},
    activeMeetingsByTeamId: {load: async () => []}
  }
  return {
    authToken: {sub: 'facilitator1'},
    socketId: 'socket1',
    dataLoader: {get: (name: string) => loaders[name], share: () => 'op', clearAll: () => {}}
  } as unknown as GQLContext
}

const info = {} as GraphQLResolveInfo
const resolveUpdate = updateNewCheckInQuestion
if (typeof resolveUpdate !== 'function') throw new Error('resolver must be a function')

const update = (checkInQuestion: string, phase: CheckInPhase, pastMeetings: PastMeeting[] = []) =>
  resolveUpdate(
    {},
    {meetingId: 'meeting1', checkInQuestion},
    buildContext(phase, pastMeetings),
    info
  )

const questionCardIds = CHECK_IN_DECK.filter(({kind}) => kind === 'question').map(({id}) => id)

const finishedMeetingWithCard = (checkInCardId: string, createdAt: number): PastMeeting => ({
  createdAt: new Date(createdAt),
  phases: [buildPhase({checkInCardId, stages: [buildStage('pastStage', true)]})]
})

describe('updateNewCheckInQuestion', () => {
  it('deals the next card from the deck and remembers the one swapped away', async () => {
    const phase = buildPhase({checkInCardId: 'q003'})
    await update('', phase)
    const card = getCheckInCard(phase.checkInCardId!)
    expect(card?.kind).toBe('question')
    expect(card?.id).not.toBe('q003')
    expect(phase.checkInQuestion).toBe(toStoredCheckInQuestion(card!.text))
    expect(phase.skippedCheckInCardIds).toEqual(['q003'])
  })

  it('deals the one card the team has neither played nor swapped away', async () => {
    const pastMeetings = questionCardIds
      .filter((cardId) => cardId !== 'q002' && cardId !== 'q003')
      .map((cardId, idx) => finishedMeetingWithCard(cardId, 1000 + idx))
    const phase = buildPhase({checkInCardId: 'q003'})
    await update('', phase, pastMeetings)
    expect(phase.checkInCardId).toBe('q002')
  })

  it('once the team has played every card, deals the one played longest ago', async () => {
    const pastMeetings = questionCardIds.map((cardId, idx) =>
      finishedMeetingWithCard(cardId, cardId === 'q010' ? 1 : 1000 + idx)
    )
    const phase = buildPhase({checkInCardId: 'q003'})
    await update('', phase, pastMeetings)
    expect(phase.checkInCardId).toBe('q010')
  })

  it('replaces the card with a typed question, which never counts as a card', async () => {
    const phase = buildPhase({checkInCardId: 'q003', skippedCheckInCardIds: ['q002']})
    const typedQuestion = toStoredCheckInQuestion('What did you have for breakfast?')
    await update(typedQuestion, phase)
    expect(phase.checkInQuestion).toBe(typedQuestion)
    expect(phase.checkInCardId).toBeNull()
    expect(phase.skippedCheckInCardIds).toEqual(['q002', 'q003'])
  })

  it('keeps the card when the facilitator sends its own words back unchanged', async () => {
    const phase = buildPhase({checkInCardId: 'q003'})
    const sameWords = JSON.stringify({
      type: 'doc',
      content: [{type: 'paragraph', attrs: {}, content: [{type: 'text', text: worriedQuestion}]}]
    })
    await update(sameWords, phase)
    expect(phase.checkInCardId).toBe('q003')
    expect(phase.skippedCheckInCardIds).toEqual([])
  })

  it('treats a typed question as the facilitator’s own, even when it matches another card', async () => {
    const phase = buildPhase({checkInCardId: 'q003'})
    const otherCardText = toStoredCheckInQuestion(getCheckInCard('q004')!.text)
    await update(otherCardText, phase)
    expect(phase.checkInCardId).toBeNull()
    expect(phase.skippedCheckInCardIds).toEqual(['q003'])
  })

  it('gives a meeting from before the deck its first card on Refresh, but not when typed', async () => {
    const typedPhase = buildPhase()
    await update(toStoredCheckInQuestion('What did you have for breakfast?'), typedPhase)
    expect(typedPhase.checkInCardId).toBeUndefined()
    expect(typedPhase.skippedCheckInCardIds).toBeUndefined()
    const refreshedPhase = buildPhase()
    await update('', refreshedPhase)
    expect(getCheckInCard(refreshedPhase.checkInCardId!)?.kind).toBe('question')
    expect(refreshedPhase.skippedCheckInCardIds).toEqual([])
  })
})
