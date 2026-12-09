import useAtmosphere from '../../hooks/useAtmosphere'
import {useRequestPageAccessMutation} from '../../mutations/useRequestPageAccessMutation'
import useSetNotificationStatusMutation from '../../mutations/useSetNotificationStatusMutation'
import getMutationError from '../../utils/relay/getMutationError'

const useRequestPageAccessFromNotification = (notificationId: string, pageId: string) => {
  const atmosphere = useAtmosphere()
  const [execute, submitting] = useRequestPageAccessMutation()
  const [setNotificationStatus] = useSetNotificationStatusMutation()

  const handleResult = (code: unknown) => {
    if (!code || code === 'TOO_MANY_REQUESTS') {
      setNotificationStatus({variables: {notificationId, status: 'CLICKED'}})
      return
    }
    atmosphere.eventEmitter.emit('addSnackbar', {
      key: 'requestPageAccessFromNotification',
      message: 'Couldn’t request access. Try again.',
      autoDismiss: 10
    })
  }

  const send = (note: string) => {
    if (submitting) return
    execute({
      variables: {pageId, reason: note.trim(), role: 'viewer'},
      onError: (error) => handleResult(getMutationError(error).code ?? 'ERROR'),
      onCompleted: (_response, errors) => {
        const firstError = errors?.[0]
        handleResult(firstError ? (firstError.extensions?.code ?? 'ERROR') : null)
      }
    })
  }

  return [send, submitting] as const
}

export default useRequestPageAccessFromNotification
