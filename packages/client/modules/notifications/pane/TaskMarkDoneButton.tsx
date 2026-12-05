import type {RefObject} from 'react'
import useAtmosphere from '../../../hooks/useAtmosphere'
import {snackOnError} from '../../../mutations/handlers/snackOnError'
import useSetNotificationStatusMutation from '../../../mutations/useSetNotificationStatusMutation'
import useUpdateTaskMutation from '../../../mutations/useUpdateTaskMutation'
import {Button} from '../../../ui/Button/Button'
import {cn} from '../../../ui/cn'
import focusOutlineClassName from '../../../ui/focusOutlineClassName'
import getMutationError from '../../../utils/relay/getMutationError'
import {TASK_UNAVAILABLE_MESSAGE} from './TaskUnavailableCard'

interface Props {
  taskId: string
  notificationId: string
  buttonRef?: RefObject<HTMLButtonElement | null>
}

const TaskMarkDoneButton = ({taskId, notificationId, buttonRef}: Props) => {
  const atmosphere = useAtmosphere()
  const [updateTask, submitting] = useUpdateTaskMutation()
  const [setNotificationStatus] = useSetNotificationStatusMutation()
  const markDone = () => {
    if (submitting) return
    updateTask({
      variables: {updatedTask: {id: taskId, status: 'done'}, area: 'userDash'},
      onCompleted: () => {
        setNotificationStatus({variables: {notificationId, status: 'CLICKED'}})
      },
      onError: (error) => {
        const {code} = getMutationError(error)
        const isTaskUnavailable = code === 'NOT_FOUND' || code === 'FORBIDDEN'
        snackOnError(
          atmosphere,
          'updateTaskError'
        )(isTaskUnavailable ? {message: TASK_UNAVAILABLE_MESSAGE} : error)
      }
    })
  }
  return (
    <Button
      ref={buttonRef}
      variant='outline'
      size='md'
      className={cn(focusOutlineClassName, 'aria-disabled:opacity-50')}
      aria-disabled={submitting}
      onClick={markDone}
    >
      Mark done
    </Button>
  )
}

export default TaskMarkDoneButton
