import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useSetNotificationStatusMutation as TUseSetNotificationStatusMutation} from '../__generated__/useSetNotificationStatusMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import {snackOnError} from './handlers/snackOnError'
import {
  getNotificationStatusOptimisticUpdater,
  isImpersonationSession
} from './SetNotificationStatusMutation'

const mutation = graphql`
  mutation useSetNotificationStatusMutation(
    $notificationId: ID
    $notificationIds: [ID!]
    $before: DateTime
    $status: NotificationStatusEnum!
  ) {
    setNotificationStatus(
      notificationId: $notificationId
      notificationIds: $notificationIds
      before: $before
      status: $status
    ) {
      ...SetNotificationStatusMutation_notification @relay(mask: false)
    }
  }
`

const useSetNotificationStatusMutation = () => {
  const [commit, submitting] = useMutation<TUseSetNotificationStatusMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (config: UseMutationConfig<TUseSetNotificationStatusMutation>) => {
    if (isImpersonationSession(atmosphere)) return
    commit({
      optimisticUpdater: getNotificationStatusOptimisticUpdater(config.variables),
      onError: snackOnError(atmosphere),
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useSetNotificationStatusMutation
