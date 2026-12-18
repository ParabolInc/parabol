import type {GraphQLResolveInfo} from 'graphql'
import type {IcebreakerCard, IcebreakerResponse} from '../../../../postgres/types'
import type {CheckInPhase, CheckInStage} from '../../../../postgres/types/NewMeetingPhase'
import {getQuestionText, toStoredIcebreakerQuestion} from '../../../../utils/dealIcebreakerCard'
import {getIcebreakerRoundId} from '../../../../utils/icebreakerRound'
import publish from '../../../../utils/publish'
import type {GQLContext} from '../../../graphql'
import {generateIcebreakerQuestionForTeam} from '../../../mutations/helpers/generateIcebreakerQuestionForTeam'
import CheckInPhaseResolvers from '../../types/CheckInPhase'
import nextIcebreakerQuestion from '../nextIcebreakerQuestion'
import restoreIcebreakerRound from '../restoreIcebreakerRound'
import updateNewCheckInQuestion from '../updateNewCheckInQuestion'

jest.mock('../../../../postgres/select', () => ({
  selectIcebreakerCards: () => ({execute: async () => mockDeck})
}))
const mockMeetingUpdates: Record<string, unknown>[] = []
jest.mock('../../../../utils/publish', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../../../mutations/helpers/generateIcebreakerQuestionForTeam', () => ({
  generateIcebreakerQuestionForTeam: jest.fn()
}))
jest.mock('../../../../postgres/getKysely', () => ({
  __esModule: true,
  default: () => ({
    updateTable: () => ({
      set: (update: Record<string, unknown>) => {
        mockMeetingUpdates.push(update)
        return {where: () => ({execute: async () => []})}
      }
    })
  })
}))

const worriedQuestion = 'What’s something you’re worried about?'

const mockCard = (id: string, kind: IcebreakerCard['kind'], text = id): IcebreakerCard => ({
  id,
  kind,
  text,
  legacyTexts: [],
  spectrum:
    kind === 'spectrum'
      ? {
          artworkKey: 'weather',
          start: {label: 'Sunny', description: 'Clear skies'},
          end: {label: 'Rainy', description: 'Need an umbrella'}
        }
      : null
})
const mockDeck = [
  mockCard('q002', 'question'),
  mockCard('q003', 'question', worriedQuestion),
  mockCard('q004', 'question'),
  mockCard('q010', 'question'),
  mockCard('p01', 'picture'),
  mockCard('p03', 'picture'),
  mockCard('s01', 'spectrum'),
  mockCard('s02', 'spectrum')
]
const getIcebreakerCard = (cardId: string) => mockDeck.find(({id}) => id === cardId)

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
  checkInQuestion: toStoredIcebreakerQuestion(worriedQuestion),
  ...fields
})

interface PastMeeting {
  createdAt: Date
  phases: CheckInPhase[]
}

// what can change while AI writes: the facilitator moving on, or someone answering
interface Meanwhile {
  facilitatorStageId: string
  responses: IcebreakerResponse[]
}

const buildContext = (
  phase: CheckInPhase,
  pastMeetings: PastMeeting[] = [],
  facilitatorStageId = phase.stages[0].id,
  meanwhile: Meanwhile = {facilitatorStageId, responses: []}
) => {
  const loaders: Record<string, unknown> = {
    icebreakerCards: {load: async (id: string) => getIcebreakerCard(id)},
    newMeetings: {
      load: async () => ({
        id: 'meeting1',
        endedAt: null,
        teamId: 'team1',
        facilitatorStageId: meanwhile.facilitatorStageId,
        phases: [phase]
      }),
      clear: () => {}
    },
    completedMeetingsByTeamId: {load: async () => pastMeetings},
    activeMeetingsByTeamId: {load: async () => [], clear: () => {}},
    icebreakerResponsesByMeetingId: {load: async () => meanwhile.responses, clear: () => {}}
  }
  return {
    authToken: {sub: 'facilitator1'},
    socketId: 'socket1',
    dataLoader: {get: (name: string) => loaders[name], share: () => 'op', clearAll: () => {}}
  } as unknown as GQLContext
}

const info = {} as GraphQLResolveInfo
const resolveUpdate = updateNewCheckInQuestion
const resolveRestore = restoreIcebreakerRound
const resolveNext = nextIcebreakerQuestion
if (
  typeof resolveNext !== 'function' ||
  typeof resolveUpdate !== 'function' ||
  typeof resolveRestore !== 'function'
) {
  throw new Error('resolvers must be functions')
}

const update = (checkInQuestion: string, phase: CheckInPhase, pastMeetings: PastMeeting[] = []) =>
  resolveUpdate(
    {},
    {meetingId: 'meeting1', checkInQuestion},
    buildContext(phase, pastMeetings),
    info
  )

const questionCardIds = mockDeck.filter(({kind}) => kind === 'question').map(({id}) => id)

const finishedMeetingWithCard = (icebreakerCardId: string, createdAt: number): PastMeeting => ({
  createdAt: new Date(createdAt),
  phases: [buildPhase({icebreakerCardId, stages: [buildStage('pastStage', true)]})]
})

describe('updateNewCheckInQuestion', () => {
  it('deals the next card from the deck and remembers the one swapped away', async () => {
    const phase = buildPhase({icebreakerCardId: 'q003'})
    await update('', phase)
    const card = getIcebreakerCard(phase.icebreakerCardId!)
    expect(card?.kind).toBe('question')
    expect(card?.id).not.toBe('q003')
    expect(phase.checkInQuestion).toBe(toStoredIcebreakerQuestion(card!.text))
    expect(phase.skippedIcebreakerCardIds).toEqual(['q003'])
  })

  it('deals the one card the team has neither played nor swapped away', async () => {
    const pastMeetings = questionCardIds
      .filter((cardId) => cardId !== 'q002' && cardId !== 'q003')
      .map((cardId, idx) => finishedMeetingWithCard(cardId, 1000 + idx))
    const phase = buildPhase({icebreakerCardId: 'q003'})
    await update('', phase, pastMeetings)
    expect(phase.icebreakerCardId).toBe('q002')
  })

  it('once the team has played every card, deals the one played longest ago', async () => {
    const pastMeetings = questionCardIds.map((cardId, idx) =>
      finishedMeetingWithCard(cardId, cardId === 'q010' ? 1 : 1000 + idx)
    )
    const phase = buildPhase({icebreakerCardId: 'q003'})
    await update('', phase, pastMeetings)
    expect(phase.icebreakerCardId).toBe('q010')
  })

  it('replaces the card with a typed question, which never counts as a card', async () => {
    const phase = buildPhase({icebreakerCardId: 'q003', skippedIcebreakerCardIds: ['q002']})
    const typedQuestion = toStoredIcebreakerQuestion('What did you have for breakfast?')
    await update(typedQuestion, phase)
    expect(phase.checkInQuestion).toBe(typedQuestion)
    expect(phase.icebreakerCardId).toBeNull()
    expect(phase.skippedIcebreakerCardIds).toEqual(['q002', 'q003'])
  })

  it('keeps the card when the facilitator sends its own words back unchanged', async () => {
    const phase = buildPhase({icebreakerCardId: 'q003'})
    const sameWords = JSON.stringify({
      type: 'doc',
      content: [{type: 'paragraph', attrs: {}, content: [{type: 'text', text: worriedQuestion}]}]
    })
    await update(sameWords, phase)
    expect(phase.icebreakerCardId).toBe('q003')
    expect(phase.skippedIcebreakerCardIds ?? []).toEqual([])
  })

  it('treats a typed question as the facilitator’s own, even when it matches another card', async () => {
    const phase = buildPhase({icebreakerCardId: 'q003'})
    const otherCardText = toStoredIcebreakerQuestion(getIcebreakerCard('q004')!.text)
    await update(otherCardText, phase)
    expect(phase.icebreakerCardId).toBeNull()
    expect(phase.skippedIcebreakerCardIds).toEqual(['q003'])
  })

  it('gives a meeting from before the deck its first card on Refresh, but not when typed', async () => {
    const typedPhase = buildPhase()
    await update(toStoredIcebreakerQuestion('What did you have for breakfast?'), typedPhase)
    expect(typedPhase.icebreakerCardId).toBeUndefined()
    expect(typedPhase.skippedIcebreakerCardIds).toBeUndefined()
    const refreshedPhase = buildPhase()
    await update('', refreshedPhase)
    expect(getIcebreakerCard(refreshedPhase.icebreakerCardId!)?.kind).toBe('question')
    expect(refreshedPhase.skippedIcebreakerCardIds ?? []).toEqual([])
  })

  it('starts a new round of answers for a new question, but not for the same words', async () => {
    const phase = buildPhase({icebreakerCardId: 'q003'})
    await update('', phase)
    const dealtRoundId = phase.icebreakerRoundId
    expect(dealtRoundId).toBeDefined()
    expect(dealtRoundId).not.toBe(phase.id)
    await update(phase.checkInQuestion.replace('}]}]}', '}],"attrs":{}}]}'), phase)
    expect(phase.icebreakerRoundId).toBe(dealtRoundId)
  })

  it('keeps counting an AI-written question the facilitator edits, but not a dealt card', async () => {
    const phase = buildPhase({
      icebreakerCardId: null,
      isAIWrittenQuestion: true,
      checkInQuestion: toStoredIcebreakerQuestion('What small thing made your week?')
    })
    await update(toStoredIcebreakerQuestion('What small thing made your month?'), phase)
    expect(phase.isAIWrittenQuestion).toBe(true)
    await update('', phase)
    expect(phase.isAIWrittenQuestion).toBe(false)
  })

  it('rejects an edit from a stale round even if the words still match', async () => {
    const phase = buildPhase({icebreakerRoundId: 'newRound'})
    const edit = resolveUpdate(
      {},
      {meetingId: 'meeting1', roundId: 'oldRound', checkInQuestion: phase.checkInQuestion},
      buildContext(phase),
      info
    )
    await expect(edit).rejects.toMatchObject({extensions: {code: 'CONFLICT'}})
    expect(phase.icebreakerRoundId).toBe('newRound')
  })

  it('needs the app, which names the round, to reset finished turns, while an old caller still swaps around them', async () => {
    const phase = buildPhase({
      icebreakerCardId: 'q003',
      stages: [buildStage('stage1', true), buildStage('stage2')]
    })
    const appSwap = resolveUpdate(
      {},
      {meetingId: 'meeting1', roundId: 'phase1', checkInQuestion: ''},
      buildContext(phase),
      info
    )
    await expect(appSwap).rejects.toMatchObject({extensions: {code: 'CONFLICT'}})
    expect(phase.icebreakerCardId).toBe('q003')
    await update('', phase)
    expect(phase.icebreakerCardId).not.toBe('q003')
    expect(phase.stages.map(({isComplete}) => isComplete)).toEqual([true, false])
    expect(phase.replacedRound).toBeUndefined()
  })
})

describe('restarting the round and bringing it back', () => {
  const restart = (phase: CheckInPhase, facilitatorStageId?: string) =>
    resolveNext(
      {},
      {
        meetingId: 'meeting1',
        roundId: getIcebreakerRoundId(phase),
        kind: 'question',
        confirmReset: true
      },
      buildContext(phase, [], facilitatorStageId),
      info
    )
  const restore = (phase: CheckInPhase) =>
    resolveRestore(
      {},
      {meetingId: 'meeting1', roundId: getIcebreakerRoundId(phase)},
      buildContext(phase),
      info
    )

  it('does not offer Undo when the confirmed round had no answers', async () => {
    const phase = buildPhase()
    await restart(phase)
    expect(phase.replacedRound).toBeNull()
  })

  it('rejects Undo from an earlier restart and preserves the most recent round', async () => {
    const phase = buildPhase({stages: [buildStage('stage1', true)]})
    await restart(phase)
    const roundId = getIcebreakerRoundId(phase)
    phase.stages[0].isComplete = true
    await restart(phase)
    const latest = getIcebreakerRoundId(phase)
    const undo = resolveRestore({}, {meetingId: 'meeting1', roundId}, buildContext(phase), info)
    await expect(undo).rejects.toMatchObject({extensions: {code: 'CONFLICT'}})
    expect(getIcebreakerRoundId(phase)).toBe(latest)
    expect(phase.replacedRound?.round.id).toBe(roundId)
  })

  it('clears the finished turns and saves the round it replaced', async () => {
    const phase = buildPhase({
      icebreakerCardId: 'q003',
      stages: [buildStage('stage1', true), buildStage('stage2', true), buildStage('stage3')]
    })
    mockMeetingUpdates.length = 0
    await restart(phase, 'stage3')
    expect(phase.stages.map(({isComplete}) => isComplete)).toEqual([false, false, false])
    expect(phase.icebreakerCardId).not.toBe('q003')
    expect(phase.replacedRound).toEqual({
      round: {
        id: 'phase1',
        question: toStoredIcebreakerQuestion(worriedQuestion),
        cardId: 'q003',
        kind: 'question',
        isAIWritten: false
      },
      completedStageIds: ['stage1', 'stage2'],
      facilitatorStageId: 'stage3'
    })
    expect(mockMeetingUpdates[0]?.facilitatorStageId).toBe('stage1')
  })

  it('refuses to restart once the meeting has moved past the Icebreaker', async () => {
    const phase = buildPhase({stages: [buildStage('stage1', true)]})
    await expect(restart(phase, 'reflectStage')).rejects.toThrow('moved past the Icebreaker')
    expect(phase.stages[0].isComplete).toBe(true)
  })

  it('brings back the old question and finished turns, and never deals the undone card again', async () => {
    const phase = buildPhase({
      icebreakerCardId: 'q003',
      skippedIcebreakerCardIds: ['q002'],
      stages: [buildStage('stage1', true), buildStage('stage2')]
    })
    await restart(phase, 'stage2')
    const restartCardId = phase.icebreakerCardId!
    await update('', phase)
    const laterCardId = phase.icebreakerCardId!
    mockMeetingUpdates.length = 0
    await restore(phase)
    expect(publish).toHaveBeenLastCalledWith(
      expect.anything(),
      'meeting1',
      'UpdateNewCheckInQuestionPayload',
      {meetingId: 'meeting1'},
      expect.anything()
    )
    expect(mockMeetingUpdates[0]?.facilitatorStageId).toBe('stage2')
    expect(phase.icebreakerRoundId).toBe('phase1')
    expect(phase.checkInQuestion).toBe(toStoredIcebreakerQuestion(worriedQuestion))
    expect(phase.icebreakerCardId).toBe('q003')
    expect(phase.stages.map(({isComplete}) => isComplete)).toEqual([true, false])
    expect(phase.replacedRound).toBeNull()
    expect([...phase.skippedIcebreakerCardIds!].sort()).toEqual(
      ['q002', restartCardId, laterCardId].sort()
    )
  })

  it('refuses to bring the round back once the meeting has moved past the Icebreaker', async () => {
    const phase = buildPhase({icebreakerCardId: 'q003', stages: [buildStage('stage1', true)]})
    await restart(phase)
    const restoreAfterMovingOn = resolveRestore(
      {},
      {meetingId: 'meeting1', roundId: getIcebreakerRoundId(phase)},
      buildContext(phase, [], 'reflectStage'),
      info
    )
    await expect(restoreAfterMovingOn).rejects.toThrow('moved past the Icebreaker')
  })

  it('has nothing to bring back when the round never restarted', async () => {
    await expect(restore(buildPhase())).rejects.toThrow('no restart to undo')
  })
})

describe('nextIcebreakerQuestion', () => {
  const mockGenerate = jest.mocked(generateIcebreakerQuestionForTeam)
  const aiPicture = 'Show us your desk at its messiest.'
  const resolveKind = CheckInPhaseResolvers.icebreakerKind
  if (typeof resolveKind !== 'function') throw new Error('icebreakerKind must be a function')
  const kindOf = (phase: CheckInPhase) =>
    resolveKind({...phase, meetingId: 'meeting1', teamId: 'team1'}, {}, buildContext(phase), info)
  const refresh = (phase: CheckInPhase) =>
    resolveNext(
      {},
      {meetingId: 'meeting1', roundId: getIcebreakerRoundId(phase), confirmReset: false},
      buildContext(phase),
      info
    )
  const deal = (
    phase: CheckInPhase,
    kind: 'question' | 'picture' | 'spectrum',
    confirmReset = false
  ) =>
    resolveNext(
      {},
      {meetingId: 'meeting1', roundId: getIcebreakerRoundId(phase), kind, confirmReset},
      buildContext(phase, [], phase.stages.at(-1)!.id),
      info
    )

  beforeEach(() => {
    process.env.GIF_SECRET = 'gif-secret'
    mockGenerate.mockReset()
    mockGenerate.mockResolvedValue(aiPicture)
  })
  afterAll(() => {
    delete process.env.GIF_SECRET
  })

  it('writes a picture question, which stays a picture without a card to say so', async () => {
    const phase = buildPhase({icebreakerCardId: 'p03'})
    await refresh(phase)
    expect(mockGenerate).toHaveBeenCalledWith('team1', phase, expect.anything(), 'picture')
    expect(getQuestionText(phase.checkInQuestion)).toBe(aiPicture)
    expect(phase.icebreakerCardId).toBeNull()
    expect(phase.isAIWrittenQuestion).toBe(true)
    expect(await kindOf(phase)).toBe('picture')
  })

  it('writes a plain question when no kind is asked for', async () => {
    mockGenerate.mockResolvedValue('What small thing made your week?')
    const phase = buildPhase()
    await refresh(phase)
    expect(mockGenerate).toHaveBeenCalledWith('team1', phase, expect.anything(), 'question')
    expect(await kindOf(phase)).toBe('question')
  })

  it('deals the next card of the same kind when AI can’t write one', async () => {
    mockGenerate.mockResolvedValueOnce(null)
    const phase = buildPhase({icebreakerCardId: 'p03'})
    await refresh(phase)
    expect(phase.icebreakerCardId).not.toBe('p03')
    expect(getIcebreakerCard(phase.icebreakerCardId!)?.kind).toBe('picture')
    expect(phase.isAIWrittenQuestion).toBe(false)
    expect(await kindOf(phase)).toBe('picture')
    mockGenerate.mockResolvedValueOnce(null)
    const plainPhase = buildPhase({icebreakerCardId: 'q003'})
    await refresh(plainPhase)
    expect(getIcebreakerCard(plainPhase.icebreakerCardId!)?.kind).toBe('question')
  })

  it('still fails on an error that isn’t AI declining', async () => {
    mockGenerate.mockRejectedValueOnce(new Error('a bug'))
    const phase = buildPhase({icebreakerCardId: 'p03'})
    await expect(refresh(phase)).rejects.toThrow('a bug')
    expect(phase.icebreakerCardId).toBe('p03')
  })

  const generateWhile = (
    phase: CheckInPhase,
    changeMeanwhile: (meanwhile: Meanwhile) => void,
    {
      confirmReset = false,
      roundId = getIcebreakerRoundId(phase)
    }: {confirmReset?: boolean; roundId?: string} = {}
  ) => {
    const meanwhile: Meanwhile = {facilitatorStageId: phase.stages[0].id, responses: []}
    mockGenerate.mockImplementationOnce(async () => {
      changeMeanwhile(meanwhile)
      return aiPicture
    })
    return resolveNext(
      {},
      {meetingId: 'meeting1', roundId, confirmReset},
      buildContext(phase, [], phase.stages[0].id, meanwhile),
      info
    )
  }
  const priyaAnswer = {
    meetingId: 'meeting1',
    userId: 'priya',
    roundId: 'phase1',
    text: 'A cat at a keyboard',
    spectrumPosition: null,
    gifUrl: null
  } as IcebreakerResponse

  it('checks for existing answers before asking AI to refresh', async () => {
    const phase = buildPhase()
    const context = buildContext(phase, [], 'stage1', {
      facilitatorStageId: 'stage1',
      responses: [priyaAnswer]
    })
    const refresh = resolveNext(
      {},
      {meetingId: 'meeting1', roundId: 'phase1', confirmReset: false},
      context,
      info
    )
    await expect(refresh).rejects.toMatchObject({extensions: {code: 'CONFLICT'}})
    expect(mockGenerate).not.toHaveBeenCalled()
  })

  it('changes nothing once the facilitator has left the Icebreaker while AI wrote', async () => {
    const phase = buildPhase({icebreakerCardId: 'p03'})
    const leftIcebreaker = generateWhile(phase, (meanwhile) => {
      meanwhile.facilitatorStageId = 'reflectStage'
    })
    await expect(leftIcebreaker).rejects.toMatchObject({extensions: {code: 'CONFLICT'}})
    expect(phase.icebreakerCardId).toBe('p03')
  })

  it('clears no answer given while AI wrote, unless the facilitator agreed to reset answers', async () => {
    const answeredPhase = buildPhase({icebreakerCardId: 'p03'})
    const answeredMeanwhile = generateWhile(answeredPhase, (meanwhile) => {
      meanwhile.responses.push(priyaAnswer)
    })
    await expect(answeredMeanwhile).rejects.toMatchObject({extensions: {code: 'CONFLICT'}})
    expect(answeredPhase.icebreakerCardId).toBe('p03')
    const finishedPhase = buildPhase({icebreakerCardId: 'p03'})
    const finishedMeanwhile = generateWhile(finishedPhase, () => {
      finishedPhase.stages[0].isComplete = true
    })
    await expect(finishedMeanwhile).rejects.toMatchObject({extensions: {code: 'CONFLICT'}})
    const agreedPhase = buildPhase({icebreakerCardId: 'p03'})
    await generateWhile(agreedPhase, (meanwhile) => meanwhile.responses.push(priyaAnswer), {
      confirmReset: true
    })
    expect(getQuestionText(agreedPhase.checkInQuestion)).toBe(aiPicture)
    expect(agreedPhase.replacedRound?.round.cardId).toBe('p03')
  })

  it('leaves alone a question someone else changed while AI wrote', async () => {
    const phase = buildPhase({icebreakerCardId: 'p03'})
    const swappedMeanwhile = generateWhile(phase, () => {
      phase.icebreakerRoundId = 'otherSwap'
      phase.icebreakerCardId = 'p01'
    })
    await expect(swappedMeanwhile).rejects.toMatchObject({extensions: {code: 'CONFLICT'}})
    expect(phase.icebreakerRoundId).toBe('otherSwap')
    expect(phase.icebreakerCardId).toBe('p01')
  })

  it('refuses a swap of a question the facilitator no longer sees, before asking AI', async () => {
    const phase = buildPhase({icebreakerCardId: 'p03'})
    const staleSwap = generateWhile(phase, () => {}, {roundId: 'roundSeenEarlier'})
    await expect(staleSwap).rejects.toMatchObject({extensions: {code: 'CONFLICT'}})
    expect(mockGenerate).not.toHaveBeenCalled()
    expect(phase.icebreakerCardId).toBe('p03')
  })

  it('deals a new card when AI repeats the question', async () => {
    const phase = buildPhase({icebreakerCardId: 'q003'})
    mockGenerate.mockResolvedValueOnce(worriedQuestion)
    await refresh(phase)
    expect(phase.icebreakerCardId).not.toBe('q003')
    expect(await kindOf(phase)).toBe('question')
    expect(phase.isAIWrittenQuestion).toBe(false)
  })

  it('deals explicit kinds and refreshes a spectrum without AI', async () => {
    const phase = buildPhase({icebreakerCardId: 's01'})
    const resolveSpectrum = CheckInPhaseResolvers.spectrum
    if (typeof resolveSpectrum !== 'function') throw new Error('spectrum must be a function')
    const spectrum = () =>
      resolveSpectrum(
        {...phase, meetingId: 'meeting1', teamId: 'team1'},
        {},
        buildContext(phase),
        info
      )
    await refresh(phase)
    expect(phase.icebreakerCardId).not.toBe('s01')
    const card = getIcebreakerCard(phase.icebreakerCardId!)!
    expect(card.kind).toBe('spectrum')
    expect(await spectrum()).toEqual(card.spectrum)
    await deal(phase, 'picture')
    expect(await kindOf(phase)).toBe('picture')
    expect(await spectrum()).toBeNull()
    expect(mockGenerate).not.toHaveBeenCalled()
  })

  it('lets a dealt card or a typed question say its own kind again', async () => {
    const phase = buildPhase({icebreakerCardId: 'p03'})
    await refresh(phase)
    await deal(phase, 'question')
    expect(phase.icebreakerKind).toBeUndefined()
    expect(await kindOf(phase)).toBe('question')
    await deal(phase, 'picture')
    await refresh(phase)
    await update(toStoredIcebreakerQuestion('What did you have for breakfast?'), phase)
    expect(await kindOf(phase)).toBe('question')
  })

  it('brings a picture question AI wrote back as a picture', async () => {
    const phase = buildPhase({
      icebreakerCardId: 'p03',
      stages: [buildStage('stage1'), buildStage('stage2')]
    })
    await refresh(phase)
    phase.stages[0].isComplete = true
    await deal(phase, 'question', true)
    expect(await kindOf(phase)).toBe('question')
    await resolveRestore(
      {},
      {meetingId: 'meeting1', roundId: getIcebreakerRoundId(phase)},
      buildContext(phase),
      info
    )
    expect(phase.icebreakerCardId).toBeNull()
    expect(await kindOf(phase)).toBe('picture')
  })
})
