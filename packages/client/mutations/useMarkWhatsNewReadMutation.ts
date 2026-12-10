import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useMarkWhatsNewReadMutation as TUseMarkWhatsNewReadMutation} from '../__generated__/useMarkWhatsNewReadMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import getMutationError from '../utils/relay/getMutationError'
import {snackOnError} from './handlers/snackOnError'
import {isImpersonationSession} from './SetNotificationStatusMutation'

graphql`
  fragment useMarkWhatsNewReadMutation_notification on MarkWhatsNewReadPayload {
    whatsNewEntry {
      id
      readAt
    }
    user {
      id
      unreadNotificationCount
    }
  }
`

const mutation = graphql`
  mutation useMarkWhatsNewReadMutation($entryId: ID!) {
    markWhatsNewRead(entryId: $entryId) {
      ...useMarkWhatsNewReadMutation_notification @relay(mask: false)
    }
  }
`

const useMarkWhatsNewReadMutation = () => {
  const [commit, submitting] = useMutation<TUseMarkWhatsNewReadMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (config: UseMutationConfig<TUseMarkWhatsNewReadMutation>) => {
    if (isImpersonationSession(atmosphere)) return
    commit({
      onError: (error) => {
        if (getMutationError(error).code === 'NOT_FOUND') return
        snackOnError(atmosphere)(error)
      },
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useMarkWhatsNewReadMutation
