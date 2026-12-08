import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import {fetchQuery} from 'relay-runtime'
import type {useRequestPageAccessFromNotificationQuery} from '../../__generated__/useRequestPageAccessFromNotificationQuery.graphql'
import useAtmosphere from '../../hooks/useAtmosphere'
import {useRequestPageAccessMutation} from '../../mutations/useRequestPageAccessMutation'
import useSetNotificationStatusMutation from '../../mutations/useSetNotificationStatusMutation'
import getMutationError from '../../utils/relay/getMutationError'

const query = graphql`
  query useRequestPageAccessFromNotificationQuery($notificationId: ID!) {
    viewer {
      notification(id: $notificationId) {
        ... on NotifyPageMentioned {
          page {
            id
            viewerAccessRequestedAt
          }
        }
      }
    }
  }
`

const useRequestPageAccessFromNotification = (notificationId: string, pageId: string) => {
  const atmosphere = useAtmosphere()
  const [execute, submitting] = useRequestPageAccessMutation()
  const [setNotificationStatus] = useSetNotificationStatusMutation()
  const [isConfirming, setIsConfirming] = useState(false)

  const markClicked = () => {
    setNotificationStatus({variables: {notificationId, status: 'CLICKED'}})
  }

  const refuse = () => {
    atmosphere.eventEmitter.emit('addSnackbar', {
      key: 'requestPageAccessFromNotification',
      message: 'Couldn’t request access. Try again.',
      autoDismiss: 10
    })
  }

  const confirmServerHoldsRequest = () => {
    setIsConfirming(true)
    fetchQuery<useRequestPageAccessFromNotificationQuery>(
      atmosphere,
      query,
      {notificationId},
      {fetchPolicy: 'network-only'}
    )
      .toPromise()
      .then(
        (data) => data?.viewer.notification?.page?.viewerAccessRequestedAt ?? null,
        () => null
      )
      .then((requestedAt) => {
        if (requestedAt) markClicked()
        else refuse()
      })
      .finally(() => setIsConfirming(false))
  }

  const handleRefusal = (code: unknown) => {
    if (code === 'TOO_MANY_REQUESTS') confirmServerHoldsRequest()
    else refuse()
  }

  const send = (note: string) => {
    if (submitting || isConfirming) return
    execute({
      variables: {pageId, reason: note.trim(), role: 'viewer'},
      updater: (store) => {
        store.get(pageId)?.setValue(new Date().toISOString(), 'viewerAccessRequestedAt')
      },
      onError: (error) => handleRefusal(getMutationError(error).code ?? 'ERROR'),
      onCompleted: (_response, errors) => {
        const firstError = errors?.[0]
        if (firstError) handleRefusal(firstError.extensions?.code ?? 'ERROR')
        else markClicked()
      }
    })
  }

  return [send, submitting || isConfirming] as const
}

export default useRequestPageAccessFromNotification
