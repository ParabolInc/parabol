import {Environment, Network, Observable, RecordSource, Store} from 'relay-runtime'
import MeetingSubscriptionQuery from '../../__generated__/MeetingSubscription.graphql'
import type Atmosphere from '../../Atmosphere'
import {setConnectedServerVersion} from '../../utils/connectedServerVersion'
import MeetingSubscription from '../MeetingSubscription'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () => jest.requireActual('../../__generated__/MeetingSubscription.graphql').default
}))

const meetingId = 'meeting1'
const clientVersion = '2.4.0'
// a payload a newer release publishes under a field this client's subscription never selected
const renamedFieldName = 'PokerAnnounceDeckHoverResult'

// the server resolves every payload field the subscription selects, and only the published one is not null
const selectedPayloadFields = Object.fromEntries(
  MeetingSubscriptionQuery.operation.selections.flatMap((selection) =>
    'selections' in selection && selection.selections
      ? selection.selections.flatMap((field) =>
          field.kind === 'LinkedField' ? [[field.name, null]] : []
        )
      : []
  )
)

const createTestAtmosphere = (data: Record<string, unknown>) => {
  const environment = new Environment({
    network: Network.create(
      () => Observable.create(() => {}),
      () =>
        Observable.create((sink) => {
          sink.next({data})
          sink.complete()
        })
    ),
    store: new Store(new RecordSource())
  })
  return Object.assign(environment, {
    registerSubscription: () => 'meetingSubscription',
    unregisterSub: () => {}
  }) as unknown as Atmosphere
}

describe('MeetingSubscription', () => {
  let errorSpy: jest.SpyInstance
  let warnSpy: jest.SpyInstance
  beforeAll(() => {
    Object.assign(globalThis, {__APP_VERSION__: clientVersion})
  })
  beforeEach(() => {
    setConnectedServerVersion(clientVersion)
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    errorSpy.mockRestore()
    warnSpy.mockRestore()
  })

  it('selects the field of a DragEstimatingTaskPayload payload', async () => {
    const atmosphere = createTestAtmosphere({
      meetingSubscription: {
        fieldName: 'DragEstimatingTaskPayload',
        DragEstimatingTaskPayload: {
          meeting: {
            id: meetingId,
            __typename: 'PokerMeeting',
            phases: [
              {
                id: 'phase1',
                __typename: 'EstimatePhase',
                stages: [{id: 'stage1', __typename: 'EstimateStage'}]
              }
            ]
          }
        }
      }
    })
    MeetingSubscription(atmosphere, {meetingId}, {navigate: jest.fn()})
    expect(errorSpy).not.toHaveBeenCalledWith(
      'Notification Subscription Payload received without field:',
      'DragEstimatingTaskPayload'
    )
  })

  it('follows the facilitator and restores the answer through the shared question payload', () => {
    const gifUrl = 'https://static.klipy.com/ii/cat'
    const phase = {
      id: 'checkin',
      __typename: 'CheckInPhase',
      roundId: 'restored',
      checkInQuestion: '{}',
      icebreakerKind: 'picture',
      spectrum: null,
      wasRestarted: false,
      stages: [
        {
          id: 'restored-stage',
          __typename: 'CheckInStage',
          isComplete: false,
          hasResponse: true,
          response: {id: 'answer', gifUrl, text: 'A cat', spectrumPosition: null},
          teamMember: {id: 'member', user: {id: 'user', preferredName: 'Sam', picture: ''}}
        }
      ]
    }
    const atmosphere = createTestAtmosphere({
      meetingSubscription: {
        ...selectedPayloadFields,
        fieldName: 'UpdateNewCheckInQuestionPayload',
        UpdateNewCheckInQuestionPayload: {
          meeting: {
            id: meetingId,
            __typename: 'RetrospectiveMeeting',
            facilitatorStageId: 'restored-stage',
            phases: [phase]
          }
        }
      }
    })
    atmosphere.commitUpdate((store) => {
      const stage = store.create('first', 'CheckInStage').setValue('first', 'id')
      store
        .create(meetingId, 'RetrospectiveMeeting')
        .setValue('first', 'facilitatorStageId')
        .setLinkedRecord(stage, 'localStage')
    })
    MeetingSubscription(atmosphere, {meetingId}, {navigate: jest.fn()})
    const source = atmosphere.getStore().getSource()
    expect(source.get('checkin')?.roundId).toBe('restored')
    expect(source.get('answer')?.gifUrl).toBe(gifUrl)
    expect(source.get(meetingId)?.localStage).toEqual({__ref: 'restored-stage'})
    expect(errorSpy).not.toHaveBeenCalled()
    expect(warnSpy).not.toHaveBeenCalled()
  })

  it('keeps replies when another member deletes a poll', () => {
    const deletedAt = '2026-12-19T10:00:00Z'
    const atmosphere = createTestAtmosphere({
      meetingSubscription: {
        ...selectedPayloadFields,
        fieldName: 'DeletePollPayload',
        DeletePollPayload: {
          poll: {
            id: 'poll1',
            discussionId: 'discussion1',
            title: '[deleted]',
            deletedAt,
            viewerOptionIds: [],
            voters: [],
            options: [],
            replies: []
          }
        }
      }
    })
    atmosphere.commitUpdate((store) => {
      const reply = store.create('reply1', 'Comment').setValue('reply1', 'id')
      const poll = store.create('poll1', 'Poll').setValue('poll1', 'id')
      poll.setLinkedRecords([reply], 'replies')
      store.create('discussion1', 'Discussion').setLinkedRecord(poll, 'replyingTo')
    })

    MeetingSubscription(atmosphere, {meetingId}, {navigate: jest.fn()})

    const source = atmosphere.getStore().getSource()
    expect(source.get('poll1')).toMatchObject({deletedAt, replies: {__refs: ['reply1']}})
    expect(source.get('discussion1')?.replyingTo).toBeNull()
  })

  it('only warns of a payload a newer server publishes under a field this client never selected', async () => {
    setConnectedServerVersion('3.0.0')
    const atmosphere = createTestAtmosphere({
      meetingSubscription: {...selectedPayloadFields, fieldName: renamedFieldName}
    })
    MeetingSubscription(atmosphere, {meetingId}, {navigate: jest.fn()})
    expect(warnSpy).toHaveBeenCalledWith(
      'Notification Subscription Payload received without field:',
      renamedFieldName
    )
    expect(errorSpy).not.toHaveBeenCalled()
  })

  it('still reports a payload without its field as an error when the client is as new as the server', async () => {
    const atmosphere = createTestAtmosphere({
      meetingSubscription: {...selectedPayloadFields, fieldName: 'PokerAnnounceDeckHoverPayload'}
    })
    MeetingSubscription(atmosphere, {meetingId}, {navigate: jest.fn()})
    expect(errorSpy).toHaveBeenCalledWith(
      'Notification Subscription Payload received without field:',
      'PokerAnnounceDeckHoverPayload'
    )
    expect(warnSpy).not.toHaveBeenCalled()
  })
})
