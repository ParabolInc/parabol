import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useSetNotificationWayMutation as TSetNotificationWayMutation} from '../__generated__/useSetNotificationWayMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import getMutationError from '../utils/relay/getMutationError'
import {snackOnError} from './handlers/snackOnError'

const mutation = graphql`
  mutation useSetNotificationWayMutation(
    $way: NotificationWayEnum!
    $events: [NotificationEventEnum!]
    $event: NotificationEventEnum
    $isOn: Boolean
    $teamId: ID
  ) {
    setNotificationWay(way: $way, events: $events, event: $event, isOn: $isOn, teamId: $teamId) {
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

const useSetNotificationWayMutation = () => {
  const [commit, submitting] = useMutation<TSetNotificationWayMutation>(mutation)
  const atmosphere = useAtmosphere()
  const showError = snackOnError(atmosphere, 'setNotificationWayError')
  const execute = (config: UseMutationConfig<TSetNotificationWayMutation>, handlers?: Handlers) => {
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

export default useSetNotificationWayMutation
