import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useAddPushSubscriptionMutation as TAddPushSubscriptionMutation} from '../__generated__/useAddPushSubscriptionMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import getMutationError from '../utils/relay/getMutationError'
import {snackOnError} from './handlers/snackOnError'

const mutation = graphql`
  mutation useAddPushSubscriptionMutation($endpoint: String!, $p256dh: String!, $auth: String!) {
    addPushSubscription(endpoint: $endpoint, p256dh: $p256dh, auth: $auth) {
      user {
        ...MyNotifications_viewer
      }
    }
  }
`

const useAddPushSubscriptionMutation = () => {
  const [commit, submitting] = useMutation<TAddPushSubscriptionMutation>(mutation)
  const atmosphere = useAtmosphere()
  const showError = snackOnError(atmosphere, 'addPushSubscriptionError')
  const execute = (config: UseMutationConfig<TAddPushSubscriptionMutation>) => {
    return commit({
      onCompleted: (_res, errors) => {
        const error = errors?.[0]
        if (error) showError(error)
      },
      onError: (error) => showError(getMutationError(error)),
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useAddPushSubscriptionMutation
