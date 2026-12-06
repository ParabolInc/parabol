import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useAddCommentMutation as TUseAddCommentMutation} from '../__generated__/useAddCommentMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import clientTempId from '../utils/relay/clientTempId'
import createProxyRecord from '../utils/relay/createProxyRecord'
import {addCommentMeetingUpdater} from './AddCommentMutation'
import {snackOnError} from './handlers/snackOnError'

const mutation = graphql`
  mutation useAddCommentMutation($comment: AddCommentInput!) @raw_response_type {
    addComment(comment: $comment) {
      ...AddCommentMutation_meeting @relay(mask: false)
    }
  }
`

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
