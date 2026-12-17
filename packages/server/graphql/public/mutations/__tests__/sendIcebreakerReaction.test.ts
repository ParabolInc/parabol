import type {GraphQLResolveInfo} from 'graphql'
import type {CheckInPhase, CheckInStage} from '../../../../postgres/types/NewMeetingPhase'
import publish from '../../../../utils/publish'
import type {GQLContext} from '../../../graphql'
import sendIcebreakerReaction from '../sendIcebreakerReaction'

jest.mock('../../../../utils/publish', () => ({__esModule: true, default: jest.fn()}))

const stage = (id: string, userId: string): CheckInStage => ({
  id,
  phaseType: 'checkin',
  teamMemberId: `${userId}::team1`,
  isComplete: false,
  isNavigable: true,
  isNavigableByFacilitator: true,
  viewCount: 0
})

const checkInPhase = {
  id: 'phase1',
  phaseType: 'checkin',
  stages: [stage('stagePriya', 'priya'), stage('stageMarcus', 'marcus')]
} as unknown as CheckInPhase

const send = (viewerId: string, meeting: Record<string, unknown> = {}, reactji = 'clap') => {
  const context = {
    authToken: {sub: viewerId},
    socketId: 'socket1',
    dataLoader: {
      get: () => ({
        load: async () => ({
          id: 'meeting1',
          endedAt: null,
          facilitatorStageId: 'stagePriya',
          phases: [checkInPhase],
          ...meeting
        })
      }),
      share: () => 'op1'
    }
  } as unknown as GQLContext
  if (typeof sendIcebreakerReaction !== 'function') throw new Error('resolver must be a function')
  return sendIcebreakerReaction(
    {},
    {meetingId: 'meeting1', reactji},
    context,
    {} as GraphQLResolveInfo
  )
}

const codeOf = async (resolverResult: unknown) =>
  Promise.resolve(resolverResult).then(
    () => 'sent',
    (error: {extensions?: {code?: string}}) => error.extensions?.code
  )

describe('sendIcebreakerReaction', () => {
  beforeEach(() => jest.mocked(publish).mockClear())

  it('floats a reaction to everyone else in the meeting, and keeps nothing', async () => {
    expect(await send('marcus')).toEqual({reactji: 'clap', userId: 'marcus'})
    expect(publish).toHaveBeenCalledWith(
      'meeting',
      'meeting1',
      'SendIcebreakerReactionPayload',
      {reactji: 'clap', userId: 'marcus'},
      {mutatorId: 'socket1', operationId: 'op1'}
    )
  })

  it('takes any emoji the picker offers, and nothing else', async () => {
    expect(await send('marcus', {}, 'sloth')).toEqual({reactji: 'sloth', userId: 'marcus'})
    expect(await codeOf(send('marcus', {}, '<b>hi</b>'))).toBe('BAD_USER_INPUT')
  })

  it('lets nobody react to their own turn', async () => {
    expect(await codeOf(send('priya'))).toBe('FORBIDDEN')
    expect(publish).not.toHaveBeenCalled()
  })

  it('takes reactions only while someone has the floor in the Icebreaker', async () => {
    expect(await codeOf(send('marcus', {facilitatorStageId: 'reflectStage1'}))).toBe('CONFLICT')
    expect(await codeOf(send('marcus', {endedAt: new Date()}))).toBe('CONFLICT')
    expect(publish).not.toHaveBeenCalled()
  })
})
