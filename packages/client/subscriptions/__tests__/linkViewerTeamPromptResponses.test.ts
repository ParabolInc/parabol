import {commitLocalUpdate, Environment, Network, RecordSource, Store} from 'relay-runtime'
import type Atmosphere from '../../Atmosphere'
import linkViewerTeamPromptResponses from '../linkViewerTeamPromptResponses'

jest.mock('../../Atmosphere', () => ({
  __esModule: true,
  default: {getKey: (name: string, variables: unknown) => JSON.stringify({name, variables})}
}))

const viewerId = 'viewer'
const meetingId = 'meeting1'
const meetingChannelKey = JSON.stringify({name: 'MeetingSubscription', variables: {meetingId}})
const sharedAt = '2026-11-30T09:00:00.000Z'

const response = (id: string, userId: string, responseSharedAt: string | null) => ({
  __id: id,
  __typename: 'TeamPromptResponse',
  id,
  userId,
  sharedAt: responseSharedAt
})

const createEnvironment = (linkedResponseIds: string[]) =>
  new Environment({
    network: Network.create(async () => ({data: {}})),
    store: new Store(
      new RecordSource({
        [meetingId]: {
          __id: meetingId,
          __typename: 'TeamPromptMeeting',
          id: meetingId,
          responses: {__refs: linkedResponseIds}
        },
        ownDraft: response('ownDraft', viewerId, null),
        ownShared: response('ownShared', viewerId, sharedAt),
        teammateShared: response('teammateShared', 'teammate', sharedAt)
      })
    )
  })

const receive = (
  environment: Environment,
  linked: {responses?: string[]; teamPromptResponse?: string},
  openSubKeys: string[] = []
) => {
  const atmosphere = {
    viewerId,
    isSubscribed: (subKey: string) => openSubKeys.includes(subKey)
  } as Atmosphere
  commitLocalUpdate(environment, (store) => {
    const payload = store.create('client:teamPayload', 'ShareTeamPromptResponsesPayload')
    payload.setLinkedRecord(store.get(meetingId)!, 'meeting')
    if (linked.responses)
      payload.setLinkedRecords(
        linked.responses.map((id) => store.get(id)!),
        'responses'
      )
    if (linked.teamPromptResponse)
      payload.setLinkedRecord(store.get(linked.teamPromptResponse)!, 'teamPromptResponse')
    linkViewerTeamPromptResponses(payload, {store, atmosphere})
  })
}

const linkedIdsOf = (environment: Environment) =>
  (environment.getStore().getSource().get(meetingId)?.responses as {__refs: string[]}).__refs

test("links the viewer's own shared answer that this tab never loaded", () => {
  const environment = createEnvironment(['ownDraft'])
  receive(environment, {responses: ['ownShared']})
  expect(linkedIdsOf(environment)).toEqual(['ownDraft', 'ownShared'])
})

test("leaves teammates' answers out of the list", () => {
  const environment = createEnvironment([])
  receive(environment, {responses: ['teammateShared']})
  expect(linkedIdsOf(environment)).toEqual([])
})

test('links an answer once', () => {
  const environment = createEnvironment(['ownShared'])
  receive(environment, {teamPromptResponse: 'ownShared'})
  expect(linkedIdsOf(environment)).toEqual(['ownShared'])
})

test('leaves the list to the meeting channel in a tab that holds it', () => {
  const environment = createEnvironment([])
  receive(environment, {responses: ['ownShared']}, [meetingChannelKey])
  expect(linkedIdsOf(environment)).toEqual([])
})
