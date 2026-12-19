import {commitLocalUpdate, Environment, Network, RecordSource, Store} from 'relay-runtime'
import type Atmosphere from '../../Atmosphere'
import {handleRemoveReply} from '../DeleteCommentMutation'
import {deletePollMeetingUpdater} from '../useDeletePollMutation'
import getConnectionNodeIds from './getConnectionNodeIds'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))

const discussionId = 'discussion1'
const connId = `client:${discussionId}:__DiscussionThread_thread_connection`
const lonePollId = 'pollLone'
const repliedPollId = 'pollReplied'
const replyId = 'comment1'

const createEnvironment = (replyingTo = lonePollId) => {
  const nodeIds = [lonePollId, repliedPollId]
  const edgeIds = nodeIds.map((nodeId) => `${connId}:edge:${nodeId}`)
  const pollRecord = (id: string, replyIds: string[]) => ({
    __id: id,
    __typename: 'Poll',
    id,
    discussionId,
    deletedAt: null,
    replies: {__refs: replyIds}
  })
  return new Environment({
    network: Network.create(async () => ({data: {}})),
    store: new Store(
      new RecordSource({
        'client:root': {__id: 'client:root', __typename: '__Root', viewer: {__ref: 'user1'}},
        user1: {__id: 'user1', __typename: 'User', id: 'user1'},
        [discussionId]: {
          __id: discussionId,
          __typename: 'Discussion',
          id: discussionId,
          replyingTo: {__ref: replyingTo},
          __DiscussionThread_thread_connection: {__ref: connId}
        },
        [connId]: {__id: connId, __typename: 'ThreadableConnection', edges: {__refs: edgeIds}},
        ...Object.fromEntries(
          nodeIds.map((nodeId, idx) => [
            edgeIds[idx],
            {__id: edgeIds[idx], __typename: 'ThreadableEdge', node: {__ref: nodeId}}
          ])
        ),
        [lonePollId]: pollRecord(lonePollId, []),
        [repliedPollId]: pollRecord(repliedPollId, [replyId]),
        [replyId]: {__id: replyId, __typename: 'Comment', id: replyId}
      })
    )
  })
}

const deletePoll = (environment: Environment, pollId: string) => {
  commitLocalUpdate(environment, (store) => {
    const poll = store.get(pollId)!
    poll.setValue('2026-12-19T10:00:00.000Z', 'deletedAt')
    const payload = store.create(`client:payload:${pollId}`, 'DeletePollPayload')
    payload.setLinkedRecord(poll, 'poll')
    deletePollMeetingUpdater(payload, {atmosphere: {} as Atmosphere, store})
  })
}

describe('deletePollMeetingUpdater', () => {
  it('takes a poll without replies out of the thread and stops replying to it', () => {
    const environment = createEnvironment()
    deletePoll(environment, lonePollId)
    expect(getConnectionNodeIds(environment, connId)).toEqual([repliedPollId])
    expect(environment.getStore().getSource().get(discussionId)?.replyingTo).toBeNull()
  })

  it('keeps existing replies but closes the reply box when the poll is deleted', () => {
    const environment = createEnvironment(repliedPollId)
    deletePoll(environment, repliedPollId)
    expect(environment.getStore().getSource().get(discussionId)?.replyingTo).toBeNull()
    expect(getConnectionNodeIds(environment, connId)).toEqual([lonePollId, repliedPollId])
    expect(environment.getStore().getSource().get(repliedPollId)?.deletedAt).toBe(
      '2026-12-19T10:00:00.000Z'
    )
  })

  it('takes a deleted poll out of the thread once its last reply is removed', () => {
    const environment = createEnvironment()
    deletePoll(environment, repliedPollId)
    commitLocalUpdate(environment, (store) => handleRemoveReply(replyId, repliedPollId, store))
    expect(getConnectionNodeIds(environment, connId)).toEqual([lonePollId])
  })

  it('keeps a live poll in the thread when its last reply is removed', () => {
    const environment = createEnvironment()
    commitLocalUpdate(environment, (store) => handleRemoveReply(replyId, repliedPollId, store))
    expect(getConnectionNodeIds(environment, connId)).toEqual([lonePollId, repliedPollId])
  })
})
