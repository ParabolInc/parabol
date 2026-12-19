import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useCreatePollMutation as TUseCreatePollMutation} from '../__generated__/useCreatePollMutation.graphql'
import type {useCreatePollMutation_meeting$data} from '../__generated__/useCreatePollMutation_meeting.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import type {SharedUpdater} from '../types/relayMutations'
import getDiscussionThreadConn from './connections/getDiscussionThreadConn'
import safePutNodeInConn from './handlers/safePutNodeInConn'
import {snackOnError} from './handlers/snackOnError'

graphql`
  fragment useCreatePollMutation_meeting on CreatePollPayload {
    poll {
      ...ThreadedItem_threadable
      id
      discussionId
      threadSortOrder
      threadParentId
      updatedAt
      replies {
        id
      }
    }
  }
`

const mutation = graphql`
  mutation useCreatePollMutation($newPoll: CreatePollInput!) {
    createPoll(newPoll: $newPoll) {
      ...useCreatePollMutation_meeting @relay(mask: false)
    }
  }
`

export const createPollMeetingUpdater: SharedUpdater<useCreatePollMutation_meeting$data> = (
  payload,
  {store}
) => {
  const poll = payload.getLinkedRecord('poll')
  if (!poll) return
  const discussionId = poll.getValue('discussionId')
  if (!discussionId) return
  const threadConn = getDiscussionThreadConn(store, discussionId)
  safePutNodeInConn(threadConn, poll, store, 'threadSortOrder', true)
}

const useCreatePollMutation = () => {
  const [commit, submitting] = useMutation<TUseCreatePollMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (config: UseMutationConfig<TUseCreatePollMutation>) => {
    return commit({
      updater: (store) =>
        createPollMeetingUpdater(store.getRootField('createPoll'), {atmosphere, store}),
      onError: snackOnError(atmosphere, 'createPollError'),
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useCreatePollMutation
