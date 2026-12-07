import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useAddCommentMutation as TUseAddCommentMutation} from '../__generated__/useAddCommentMutation.graphql'
import type {useAddCommentMutation_meeting$data} from '../__generated__/useAddCommentMutation_meeting.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import type {SharedUpdater} from '../types/relayMutations'
import addNodeToArray from '../utils/relay/addNodeToArray'
import clientTempId from '../utils/relay/clientTempId'
import createProxyRecord from '../utils/relay/createProxyRecord'
import getDiscussionThreadConn from './connections/getDiscussionThreadConn'
import safePutNodeInConn from './handlers/safePutNodeInConn'
import {snackOnError} from './handlers/snackOnError'

graphql`
  fragment useAddCommentMutation_meeting on AddCommentPayload {
    comment {
      ...ThreadedItem_threadable
      ... on Comment {
        authorId: createdBy
      }
      discussionId
      threadSortOrder
      threadParentId
    }
    meetingId
  }
`

const mutation = graphql`
  mutation useAddCommentMutation($comment: AddCommentInput!) @raw_response_type {
    addComment(comment: $comment) {
      ...useAddCommentMutation_meeting @relay(mask: false)
    }
  }
`

export const addCommentMeetingUpdater: SharedUpdater<useAddCommentMutation_meeting$data> = (
  payload,
  {store}
) => {
  const meetingId = payload.getValue('meetingId')
  const meeting = store.get(meetingId)
  const rightDrawerOpen = meeting?.getValue('rightDrawerOpen')
  if (rightDrawerOpen == null) {
    meeting?.setValue(true, 'isCommentUnread')
  }
  const comment = payload.getLinkedRecord('comment')
  if (!comment) return
  const threadParentId = comment.getValue('threadParentId')
  if (threadParentId) {
    addNodeToArray(comment, store.get(threadParentId), 'replies', 'threadSortOrder')
    return
  }
  const discussionId = comment.getValue('discussionId')
  if (discussionId) {
    const threadConn = getDiscussionThreadConn(store, discussionId)
    safePutNodeInConn(threadConn, comment, store, 'threadSortOrder', true)
    const discussion = store.get(discussionId)
    if (discussion) {
      discussion.setValue((discussion.getValue('commentCount') as number) + 1, 'commentCount')
    }
  }
}

const useAddCommentMutation = () => {
  const [commit, submitting] = useMutation<TUseAddCommentMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (config: UseMutationConfig<TUseAddCommentMutation>) => {
    const optimisticCommentId = clientTempId()
    const showError = snackOnError(atmosphere)
    return commit({
      updater: (store) =>
        addCommentMeetingUpdater(store.getRootField('addComment'), {atmosphere, store}),
      optimisticUpdater: (store) => {
        const {viewerId} = atmosphere
        const {comment} = config.variables
        const {isAnonymous} = comment
        const now = new Date().toJSON()
        const optimisticComment = createProxyRecord(store, 'Comment', {
          ...comment,
          id: optimisticCommentId,
          createdAt: now,
          updatedAt: now,
          createdBy: isAnonymous ? null : viewerId,
          isActive: true,
          isViewerComment: true
        })
          .setLinkedRecord(store.get(viewerId)!, 'user')
          .setLinkedRecords([], 'reactjis')
          .setLinkedRecords([], 'replies')
        if (!isAnonymous) {
          const viewer = store.getRoot().getLinkedRecord('viewer')
          optimisticComment.setLinkedRecord(viewer, 'createdByUser')
        }
        const payload = createProxyRecord(store, 'payload', {}).setLinkedRecord(
          optimisticComment,
          'comment'
        )
        addCommentMeetingUpdater(payload, {atmosphere, store})
      },
      onCompleted: (_response, errors) => {
        const error = errors?.[0]
        if (error) showError(error)
      },
      onError: showError,
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useAddCommentMutation
