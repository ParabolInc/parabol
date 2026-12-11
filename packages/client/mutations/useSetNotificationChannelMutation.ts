import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useSetNotificationChannelMutation as TSetNotificationChannelMutation} from '../__generated__/useSetNotificationChannelMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import getMutationError from '../utils/relay/getMutationError'
import {snackOnError} from './handlers/snackOnError'

const mutation = graphql`
  mutation useSetNotificationChannelMutation(
    $teamId: ID
    $orgId: ID
    $channel: NotificationChannelInput
    $hasNoChannel: Boolean
  ) {
    setNotificationChannel(
      teamId: $teamId
      orgId: $orgId
      channel: $channel
      hasNoChannel: $hasNoChannel
    ) {
      user {
        ...MyNotifications_viewer
      }
    }
  }
`

type Handlers = {
  onSuccess?: () => void
  onFailure?: () => void
}

const useSetNotificationChannelMutation = () => {
  const [commit, submitting] = useMutation<TSetNotificationChannelMutation>(mutation)
  const atmosphere = useAtmosphere()
  const showError = snackOnError(atmosphere, 'setNotificationChannelError')
  const execute = (
    config: UseMutationConfig<TSetNotificationChannelMutation>,
    handlers?: Handlers
  ) => {
    const fail = (error: {message: string}) => {
      showError(error)
      handlers?.onFailure?.()
    }
    return commit({
      onCompleted: (_res, errors) => {
        const error = errors?.[0]
        if (error) fail(error)
        else handlers?.onSuccess?.()
      },
      onError: (error) => fail(getMutationError(error)),
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useSetNotificationChannelMutation
