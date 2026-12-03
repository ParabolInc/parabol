import {
  commitLocalUpdate,
  commitMutation,
  Environment,
  Network,
  RecordSource,
  Store
} from 'relay-runtime'
import NavigateMeetingMutationRequest, {
  type NavigateMeetingMutation as NavigateMeetingMutationType
} from '../../__generated__/NavigateMeetingMutation.graphql'
import type Atmosphere from '../../Atmosphere'
import {navigateMeetingTeamUpdater} from '../NavigateMeetingMutation'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))

const meetingId = 'meeting1'

const createTestEnvironment = (typename = 'RetrospectiveMeeting', facilitatorStageId = 'stage1') =>
  new Environment({
    network: Network.create(async () => ({
      data: {
        navigateMeeting: {
          error: null,
          meeting: {
            id: meetingId,
            __typename: typename,
            facilitatorStageId
          },
          oldFacilitatorStage: null,
          phaseComplete: null,
          unlockedStages: null
        }
      }
    })),
    store: new Store(new RecordSource())
  })

const navigate = (environment: Environment) =>
  new Promise<void>((resolve, reject) => {
    commitMutation<NavigateMeetingMutationType>(environment, {
      mutation: NavigateMeetingMutationRequest,
      variables: {meetingId},
      updater: (store) => {
        const payload = store.getRootField('navigateMeeting')
        navigateMeetingTeamUpdater(payload, {atmosphere: {} as Atmosphere, store})
      },
      onCompleted: () => resolve(),
      onError: reject
    })
  })

describe('navigateMeetingTeamUpdater', () => {
  let errorSpy: jest.SpyInstance
  beforeEach(() => {
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => {
    errorSpy.mockRestore()
  })

  it('does not report an error when the payload is the first time the viewer receives the meeting', async () => {
    await navigate(createTestEnvironment())
    const messages = errorSpy.mock.calls.map(([message]) => String(message))
    expect(messages.filter((message) => message.includes('No base meeting object'))).toEqual([])
  })

  it.each([
    ['RetrospectiveMeeting', 'stage2', 'updates'],
    ['TeamHealthMeeting', 'stage1', 'TEAM_HEALTH_RESPONSE']
  ])(
    'when the facilitator of a %s goes from stage1 to stage2, a viewer on stage1 ends up on %s',
    async (typename, expectedStageId, phaseType) => {
      const environment = createTestEnvironment(typename, 'stage2')
      commitLocalUpdate(environment, (store) => {
        const stages = ['stage1', 'stage2'].map((id) =>
          store.create(id, 'NewMeetingStage').setValue(id, 'id')
        )
        const phase = store
          .create('phase1', 'NewMeetingPhase')
          .setValue(phaseType, 'phaseType')
          .setLinkedRecords(stages, 'stages')
        store
          .create(meetingId, typename)
          .setValue(meetingId, 'id')
          .setValue('stage1', 'facilitatorStageId')
          .setLinkedRecords([phase], 'phases')
          .setLinkedRecord(phase, 'localPhase')
          .setLinkedRecord(stages[0]!, 'localStage')
      })
      await navigate(environment)
      const meeting = environment.getStore().getSource().get(meetingId)
      expect(meeting).toMatchObject({
        facilitatorStageId: 'stage2',
        localStage: {__ref: expectedStageId}
      })
    }
  )
})
