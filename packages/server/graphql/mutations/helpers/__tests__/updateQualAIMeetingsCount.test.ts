import type {CheckInPhase, CheckInStage} from '../../../../postgres/types/NewMeetingPhase'
import type {DataLoaderWorker} from '../../../graphql'
import updateQualAIMeetingsCount from '../updateQualAIMeetingsCount'

const mockTeamUpdates: Record<string, unknown>[] = []
jest.mock('../../../../postgres/getKysely', () => ({
  __esModule: true,
  default: () => ({
    updateTable: () => ({
      set: (update: Record<string, unknown>) => {
        mockTeamUpdates.push(update)
        return {where: () => ({execute: async () => []})}
      }
    })
  })
}))

const turn = (userId: string, {started, finished}: {started: boolean; finished: boolean}) =>
  ({
    id: `${userId}Stage`,
    phaseType: 'checkin',
    teamMemberId: `${userId}::team1`,
    isComplete: finished,
    isNavigable: true,
    isNavigableByFacilitator: true,
    viewCount: started ? 1 : 0,
    ...(started ? {startAt: new Date()} : {})
  }) as CheckInStage

const countTeamUpdates = async (stages: CheckInStage[]) => {
  mockTeamUpdates.length = 0
  const checkInPhase = {
    id: 'phase1',
    phaseType: 'checkin',
    stages,
    checkInGreeting: {content: 'Hola', language: 'Spanish'},
    checkInQuestion: '{}',
    isAIWrittenQuestion: true
  } as CheckInPhase
  const loaders: Record<string, unknown> = {
    meetingMembersByMeetingId: {load: async () => stages.map(({teamMemberId}) => ({teamMemberId}))},
    teams: {load: async () => ({id: 'team1', qualAIMeetingsCount: 0})},
    retroReflectionsByMeetingId: {load: async () => []},
    newMeetings: {
      loadNonNull: async () => ({id: 'meeting1', summary: null, phases: [checkInPhase]})
    }
  }
  const dataLoader = {get: (name: string) => loaders[name]} as unknown as DataLoaderWorker
  await updateQualAIMeetingsCount('meeting1', 'team1', dataLoader)
  return mockTeamUpdates.length
}

describe('counting an AI-written Icebreaker toward a Starter team’s AI meetings', () => {
  it('leaves out people who joined after the Icebreaker, whose turns finished without starting', async () => {
    const lateJoiners = [
      turn('ana', {started: true, finished: true}),
      turn('late1', {started: false, finished: true}),
      turn('late2', {started: false, finished: true})
    ]
    expect(await countTeamUpdates(lateJoiners)).toBe(0)
  })

  it('counts three turns taken out loud, though nobody wrote an answer', async () => {
    const spokenTurns = ['ana', 'priya', 'marcus'].map((userId) =>
      turn(userId, {started: true, finished: true})
    )
    expect(await countTeamUpdates(spokenTurns)).toBe(1)
  })
})
