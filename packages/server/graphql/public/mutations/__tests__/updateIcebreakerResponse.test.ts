import type {GraphQLResolveInfo} from 'graphql'
import type {IcebreakerResponse as IcebreakerResponseDB} from '../../../../postgres/types'
import type {CheckInPhase, CheckInStage} from '../../../../postgres/types/NewMeetingPhase'
import publish from '../../../../utils/publish'
import type {GQLContext} from '../../../graphql'
import CheckInStageResolvers from '../../types/CheckInStage'
import updateIcebreakerResponse from '../updateIcebreakerResponse'

const mockSavedAnswers: {values: Record<string, unknown>; set: Record<string, unknown>}[] = []
jest.mock('../../../../utils/publish', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../../../../postgres/getKysely', () => ({
  __esModule: true,
  default: () => ({
    insertInto: () => ({
      values: (values: Record<string, unknown>) => ({
        onConflict: (
          buildConflict: (oc: {
            columns: () => {doUpdateSet: (set: Record<string, unknown>) => unknown}
          }) => unknown
        ) => {
          buildConflict({
            columns: () => ({
              doUpdateSet: (set) => mockSavedAnswers.push({values, set})
            })
          })
          return {execute: async () => []}
        }
      })
    })
  })
}))

const stage = (id: string, userId: string, isComplete = false): CheckInStage => ({
  id,
  phaseType: 'checkin',
  teamMemberId: `${userId}::team1`,
  isComplete,
  isNavigable: true,
  isNavigableByFacilitator: true,
  viewCount: 0
})

const anaStage = stage('stageAna', 'ana', true)
const priyaStage = stage('stagePriya', 'priya')
const marcusStage = stage('stageMarcus', 'marcus')

const checkInPhase: CheckInPhase = {
  id: 'phase1',
  phaseType: 'checkin',
  icebreakerRoundId: 'round2',
  stages: [anaStage, priyaStage, marcusStage],
  checkInGreeting: {content: 'Hej', language: 'Swedish'},
  checkInQuestion: '{}'
}

const answer = (userId: string, roundId: string, fields: Partial<IcebreakerResponseDB> = {}) =>
  ({
    id: 1,
    meetingId: 'meeting1',
    userId,
    roundId,
    text: null,
    spectrumPosition: null,
    gifId: null,
    gifUrl: null,
    gifWidth: null,
    gifHeight: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...fields
  }) as IcebreakerResponseDB

const buildContext = (viewerId: string, responses: IcebreakerResponseDB[] = [], endedAt = null) => {
  const loaders: Record<string, unknown> = {
    newMeetings: {
      load: async () => ({
        id: 'meeting1',
        endedAt,
        teamId: 'team1',
        facilitatorStageId: 'stagePriya',
        phases: [checkInPhase]
      }),
      loadNonNull: async () => ({
        id: 'meeting1',
        teamId: 'team1',
        facilitatorStageId: 'stagePriya',
        phases: [checkInPhase]
      })
    },
    icebreakerResponsesByMeetingId: {load: async () => responses}
  }
  return {
    authToken: {sub: viewerId},
    socketId: 'socket1',
    dataLoader: {get: (name: string) => loaders[name], share: () => 'op', clearAll: () => {}}
  } as unknown as GQLContext
}

const info = {} as GraphQLResolveInfo
const resolveUpdate = updateIcebreakerResponse
const {response: resolveStageAnswer, hasResponse: resolveHasAnswer} = CheckInStageResolvers
if (
  typeof resolveUpdate !== 'function' ||
  typeof resolveStageAnswer !== 'function' ||
  typeof resolveHasAnswer !== 'function'
) {
  throw new Error('resolvers must be functions')
}

const stageSource = (dbStage: CheckInStage) =>
  ({...dbStage, meetingId: 'meeting1', teamId: 'team1'}) as unknown as Parameters<
    typeof resolveStageAnswer
  >[0]

describe('who sees an Icebreaker answer', () => {
  const marcusDraft = answer('marcus', 'round2', {text: 'A GIF of a cat'})
  const responses = [marcusDraft, answer('priya', 'round2', {text: 'My aunt’s compliment'})]

  it('shows people their own answer before their turn', async () => {
    const ctx = buildContext('marcus', responses)
    expect(await resolveStageAnswer(stageSource(marcusStage), {}, ctx, info)).toBe(marcusDraft)
  })

  it('keeps an answer face down for everyone else until its turn starts', async () => {
    const ctx = buildContext('ana', responses)
    expect(await resolveStageAnswer(stageSource(marcusStage), {}, ctx, info)).toBeNull()
    expect(await resolveHasAnswer(stageSource(marcusStage), {}, ctx, info)).toBe(true)
    const priyaAnswer = await resolveStageAnswer(stageSource(priyaStage), {}, ctx, info)
    expect(priyaAnswer?.text).toBe('My aunt’s compliment')
  })

  it('hides answers to a question the facilitator swapped away', async () => {
    const ctx = buildContext('marcus', [answer('marcus', 'round1', {text: 'old'})])
    expect(await resolveStageAnswer(stageSource(marcusStage), {}, ctx, info)).toBeNull()
  })
})

describe('updateIcebreakerResponse', () => {
  const update = (viewerId: string, response: Record<string, unknown>, roundId = 'round2') =>
    resolveUpdate({}, {meetingId: 'meeting1', roundId, response}, buildContext(viewerId), info)

  beforeEach(() => {
    mockSavedAnswers.length = 0
    jest.mocked(publish).mockClear()
  })

  it('saves the viewer’s answer in the current round and tells the meeting', async () => {
    await update('priya', {text: '  My aunt’s compliment  '})
    expect(mockSavedAnswers[0]?.values).toMatchObject({
      userId: 'priya',
      roundId: 'round2',
      text: 'My aunt’s compliment'
    })
    expect(publish).toHaveBeenCalledTimes(1)
  })

  it('keeps a picture without the words used to find it', async () => {
    const pickedPicture = {
      id: 'gif1',
      url: 'https://static.klipy.com/ii/cat',
      width: 266,
      height: 200
    }
    await update('priya', {gif: pickedPicture})
    expect(mockSavedAnswers[0]?.values).toMatchObject({gifId: 'gif1', gifUrl: pickedPicture.url})
    expect(mockSavedAnswers[0]?.values).not.toHaveProperty('gifSearch')
  })

  it('refuses an answer to a question no longer asked, like a pin still saving as the question changed', async () => {
    await expect(update('priya', {spectrumPosition: 0.4}, 'round1')).rejects.toMatchObject({
      extensions: {code: 'CONFLICT'}
    })
    expect(mockSavedAnswers).toHaveLength(0)
    expect(publish).not.toHaveBeenCalled()
  })

  it('clears a field from blank words', async () => {
    await update('priya', {text: '   '})
    expect(mockSavedAnswers[0]?.set).toMatchObject({text: null})
  })

  it('refuses answers it can’t store or show', async () => {
    await expect(update('priya', {text: 'x'.repeat(501)})).rejects.toThrow('at most 500')
    await expect(update('priya', {spectrumPosition: 1.5})).rejects.toThrow('between 0 and 1')
    const trackingPixel = {
      id: 'g',
      url: 'https://example.org/pixel.gif',
      width: 1,
      height: 1
    }
    await expect(update('priya', {gif: trackingPixel})).rejects.toThrow('searchGifs')
    await expect(update('priya', {})).rejects.toThrow('nothing to save')
  })

  it('asks people outside the Icebreaker to join it first', async () => {
    await expect(update('stranger', {text: 'hi'})).rejects.toThrow('Join the Icebreaker')
  })
})
