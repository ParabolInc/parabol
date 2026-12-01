import graphql from 'babel-plugin-relay/macro'
import {commitMutation} from 'react-relay'
import type {OptionalHandlers, StandardMutation} from '~/types/relayMutations'
import type {SetNotificationStatusMutation as TSetNotificationStatusMutation} from '../__generated__/SetNotificationStatusMutation.graphql'
import {snackOnError} from './handlers/snackOnError'

graphql`
  fragment SetNotificationStatusMutation_notification on SetNotificationStatusPayload {
    notification {
      id
      status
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

const SetNotificationStatusMutation: StandardMutation<
  TSetNotificationStatusMutation,
  OptionalHandlers
> = (atmosphere, variables, {onError, onCompleted}) => {
  if (atmosphere.authObj?.rol === 'impersonate') return {dispose: () => {}}
  return commitMutation<TSetNotificationStatusMutation>(atmosphere, {
    mutation,
    variables,
    optimisticUpdater: (store) => {
      const {notificationId, status} = variables
      const notification = store.get(notificationId)
      if (!notification) return
      notification.setValue(status, 'status')
    },
    onCompleted,
    onError: onError ?? snackOnError(atmosphere)
  })
}

export default SetNotificationStatusMutation
