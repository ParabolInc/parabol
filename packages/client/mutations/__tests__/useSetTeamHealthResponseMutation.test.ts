import {commitMutation, Environment, Network, RecordSource, Store} from 'relay-runtime'
import setTeamHealthResponseRequest, {
  type useSetTeamHealthResponseMutation as TSetTeamHealthResponseMutation
} from '../../__generated__/useSetTeamHealthResponseMutation.graphql'

const meetingId = 'meeting1'

test('answering the last question marks the check done for the viewer in the store', async () => {
  const environment = new Environment({
    network: Network.create(async () => ({
      data: {
        setTeamHealthResponse: {
          meeting: {
            id: meetingId,
            respondentCount: 1,
            respondentUserIds: [],
            isViewerComplete: true
          },
          stage: {id: 'stage1', viewerResponse: {id: 'response1', score: 3, comment: null}}
        }
      }
    })),
    store: new Store(new RecordSource())
  })
  await new Promise<void>((resolve, reject) => {
    commitMutation<TSetTeamHealthResponseMutation>(environment, {
      mutation: setTeamHealthResponseRequest,
      variables: {meetingId, stageId: 'stage1', score: 3, comment: null, isAnonymous: true},
      onCompleted: () => resolve(),
      onError: reject
    })
  })
  expect(environment.getStore().getSource().get(meetingId)?.isViewerComplete).toBe(true)
})
