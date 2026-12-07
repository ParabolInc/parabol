import graphql from 'babel-plugin-relay/macro'
import {commitMutation} from 'react-relay'
import type {RecordSourceSelectorProxy} from 'relay-runtime'
import type {OptionalHandlers, StandardMutation} from '~/types/relayMutations'
import type {
  NotificationStatusEnum,
  SetNotificationStatusMutation as TSetNotificationStatusMutation
} from '../__generated__/SetNotificationStatusMutation.graphql'
import type Atmosphere from '../Atmosphere'
import {snackOnError} from './handlers/snackOnError'

graphql`
  fragment SetNotificationStatusMutation_notification on SetNotificationStatusPayload {
    notification {
      id
      status
    }
    notifications {
      id
      status
    }
    user {
      id
      unreadNotificationCount
    }
  }
`

const mutation = graphql`
  mutation SetNotificationStatusMutation($notificationId: ID!, $status: NotificationStatusEnum!) {
    setNotificationStatus(notificationId: $notificationId, status: $status) {
      ...SetNotificationStatusMutation_notification @relay(mask: false)
    }
  }
`

export const isImpersonationSession = (atmosphere: Atmosphere) =>
  atmosphere.authObj?.rol === 'impersonate'

export const getNotificationStatusOptimisticUpdater =
  ({
    notificationId,
    notificationIds,
    status
  }: {
    notificationId?: string | null
    notificationIds?: readonly string[] | null
    status: NotificationStatusEnum
  }) =>
  (store: RecordSourceSelectorProxy) => {
    const idsToChange = notificationIds ?? (notificationId ? [notificationId] : [])
    for (const id of idsToChange) {
      store.get(id)?.setValue(status, 'status')
    }
  }

const SetNotificationStatusMutation: StandardMutation<
  TSetNotificationStatusMutation,
  OptionalHandlers
> = (atmosphere, variables, {onError, onCompleted}) => {
  if (isImpersonationSession(atmosphere)) return {dispose: () => {}}
  return commitMutation<TSetNotificationStatusMutation>(atmosphere, {
    mutation,
    variables,
    optimisticUpdater: getNotificationStatusOptimisticUpdater(variables),
    onCompleted,
    onError: onError ?? snackOnError(atmosphere)
  })
}

export default SetNotificationStatusMutation
