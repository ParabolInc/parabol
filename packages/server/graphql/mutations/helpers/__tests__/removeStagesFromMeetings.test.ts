import type {DataLoaderWorker} from '../../../graphql'
import removeStagesFromMeetings from '../removeStagesFromMeetings'

interface TestStage {
  id: string
  teamMemberId: string
  startAt?: Date
  viewCount?: number
  isNavigable?: boolean
}
interface TestPhase {
  phaseType: string
  stages: TestStage[]
}
interface MeetingRow {
  id: string
  facilitatorStageId: string
  phases: TestPhase[]
}

jest.mock('../../../../postgres/getKysely', () => {
  const meetingRows = new Map<string, MeetingRow>()
  const trx = {
    selectFrom: () => ({
      select: () => ({
        where: (_column: string, _operator: string, meetingId: string) => ({
          forUpdate: () => ({
            executeTakeFirst: async () => structuredClone(meetingRows.get(meetingId))
          })
        })
      })
    }),
    updateTable: () => ({
      set: (values: {facilitatorStageId: string; phases: string}) => ({
        where: (_column: string, _operator: string, meetingId: string) => ({
          execute: async () => {
            meetingRows.set(meetingId, {
              id: meetingId,
              facilitatorStageId: values.facilitatorStageId,
              phases: JSON.parse(values.phases)
            })
          }
        })
      })
    })
  }
  const kysely = {
    transaction: () => ({
      execute: (callback: (transaction: typeof trx) => unknown) => callback(trx)
    })
  }
  return {__esModule: true, default: () => kysely, meetingRows}
})

const {meetingRows} = jest.requireMock('../../../../postgres/getKysely') as {
  meetingRows: Map<string, MeetingRow>
}

const teamId = 'team1'
const departingMemberId = 'departingMember'
const otherDepartingMemberId = 'otherDepartingMember'
const stayingMemberId = 'stayingMember'
const departingMemberIds = [departingMemberId, otherDepartingMemberId]
const isDepartingMemberStage = (stage: TestStage) => departingMemberIds.includes(stage.teamMemberId)

const makeStandup = (
  id: string,
  stageOwners: {stageId: string; teamMemberId: string}[],
  facilitatorStageId: string
): MeetingRow => ({
  id,
  facilitatorStageId,
  phases: [
    {
      phaseType: 'RESPONSES',
      stages: stageOwners.map(({stageId, teamMemberId}) => ({id: stageId, teamMemberId}))
    }
  ]
})

const removeDepartingStages = async (meeting: MeetingRow) => {
  meetingRows.clear()
  meetingRows.set(meeting.id, structuredClone(meeting))
  const dataLoader = {
    get: (loaderName: string) => ({
      load: async () => (loaderName === 'activeMeetingsByTeamId' ? [structuredClone(meeting)] : [])
    }),
    clearAll: () => {}
  } as unknown as DataLoaderWorker
  await removeStagesFromMeetings(isDepartingMemberStage, teamId, dataLoader)
  return meetingRows.get(meeting.id)!
}

const getStageIds = (meeting: MeetingRow) =>
  meeting.phases.flatMap(({stages}) => stages.map(({id}) => id))

describe('removeStagesFromMeetings', () => {
  it('keeps a standup stage that is the only stage left, with the facilitator on it', async () => {
    const standup = makeStandup(
      'soloStandup',
      [{stageId: 'departingStage', teamMemberId: departingMemberId}],
      'departingStage'
    )
    const meeting = await removeDepartingStages(standup)
    expect(getStageIds(meeting)).toEqual(['departingStage'])
    expect(meeting.facilitatorStageId).toBe('departingStage')
  })

  it('keeps one stage when every stage matches and the facilitator is on the first', async () => {
    const standup = makeStandup(
      'departedStandupFirst',
      [
        {stageId: 'firstStage', teamMemberId: departingMemberId},
        {stageId: 'secondStage', teamMemberId: otherDepartingMemberId}
      ],
      'firstStage'
    )
    const meeting = await removeDepartingStages(standup)
    expect(getStageIds(meeting)).toEqual(['firstStage'])
    expect(meeting.facilitatorStageId).toBe('firstStage')
  })

  it('keeps one stage when every stage matches and the facilitator is on the last', async () => {
    const standup = makeStandup(
      'departedStandupLast',
      [
        {stageId: 'firstStage', teamMemberId: departingMemberId},
        {stageId: 'secondStage', teamMemberId: otherDepartingMemberId}
      ],
      'secondStage'
    )
    const meeting = await removeDepartingStages(standup)
    expect(getStageIds(meeting)).toEqual(['firstStage'])
    expect(meeting.facilitatorStageId).toBe('firstStage')
  })

  it('removes the stage and leaves a facilitatorStageId that matches no stage alone', async () => {
    const standup = makeStandup(
      'unresolvedFacilitatorStandup',
      [
        {stageId: 'departingStage', teamMemberId: departingMemberId},
        {stageId: 'stayingStage', teamMemberId: stayingMemberId}
      ],
      'missingStage'
    )
    const meeting = await removeDepartingStages(standup)
    expect(getStageIds(meeting)).toEqual(['stayingStage'])
    expect(meeting.facilitatorStageId).toBe('missingStage')
  })

  it('moves the facilitator to the next stage when its stage is removed', async () => {
    const standup = makeStandup(
      'sharedStandup',
      [
        {stageId: 'stayingStage', teamMemberId: stayingMemberId},
        {stageId: 'departingStage', teamMemberId: departingMemberId},
        {stageId: 'lastStayingStage', teamMemberId: 'lastStayingMember'}
      ],
      'departingStage'
    )
    const meeting = await removeDepartingStages(standup)
    expect(getStageIds(meeting)).toEqual(['stayingStage', 'lastStayingStage'])
    expect(meeting.facilitatorStageId).toBe('lastStayingStage')
    const facilitatorStage = meeting.phases[0]!.stages[1]!
    expect(facilitatorStage.viewCount).toBe(1)
    expect(facilitatorStage.isNavigable).toBe(true)
    expect(facilitatorStage.startAt).toBeDefined()
  })
})
