import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useDeletePollMutation as TUseDeletePollMutation} from '../__generated__/useDeletePollMutation.graphql'
import type {useDeletePollMutation_meeting$data} from '../__generated__/useDeletePollMutation_meeting.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import type {SharedUpdater} from '../types/relayMutations'
import safeRemoveNodeFromConn from '../utils/relay/safeRemoveNodeFromConn'
import getDiscussionThreadConn from './connections/getDiscussionThreadConn'
import {snackOnError} from './handlers/snackOnError'

graphql`
  fragment useDeletePollMutation_meeting on DeletePollPayload {
    poll {
      id
      title
      deletedAt
      discussionId
      viewerOptionIds
      voters {
        id
      }
      options {
        id
      }
    }
  }
`

const mutation = graphql`
  mutation useDeletePollMutation($pollId: ID!) {
    deletePoll(pollId: $pollId) {
      ...useDeletePollMutation_meeting @relay(mask: false)
    }
  }
`

export const deletePollMeetingUpdater: SharedUpdater<useDeletePollMutation_meeting$data> = (
  payload,
  {store}
) => {
  const poll = payload.getLinkedRecord('poll')
  if (!poll) return
  const replies = poll.getLinkedRecords('replies')
  if (replies && replies.length > 0) return
  const pollId = poll.getValue('id')
  const discussionId = poll.getValue('discussionId')
  if (!discussionId) return
  safeRemoveNodeFromConn(pollId, getDiscussionThreadConn(store, discussionId))
  const discussion = store.get(discussionId)
  if (discussion?.getLinkedRecord('replyingTo')?.getDataID() === pollId) {
    discussion.setValue(null, 'replyingTo')
  }
}

const useDeletePollMutation = () => {
  const [commit, submitting] = useMutation<TUseDeletePollMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (config: UseMutationConfig<TUseDeletePollMutation>) => {
    return commit({
      updater: (store) =>
        deletePollMeetingUpdater(store.getRootField('deletePoll'), {atmosphere, store}),
      onError: snackOnError(atmosphere, 'deletePollError'),
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useDeletePollMutation
