import type {SupportThreadStatusEnum} from '../../../__generated__/useSetSupportThreadStatusMutation.graphql'
import useSetSupportThreadStatusMutation from '../../../mutations/useSetSupportThreadStatusMutation'
import {Button} from '../../../ui/Button/Button'

interface Props {
  threadId: string
  status: SupportThreadStatusEnum
}

const SupportThreadStatusButton = ({threadId, status}: Props) => {
  const [execute, submitting] = useSetSupportThreadStatusMutation()
  const isResolved = status === 'resolved'
  const toggleStatus = () => {
    if (submitting) return
    execute({variables: {threadId, status: isResolved ? 'open' : 'resolved'}})
  }
  return (
    <Button
      variant='outline'
      size='sm'
      aria-disabled={submitting}
      className='aria-disabled:opacity-50'
      onClick={toggleStatus}
    >
      {isResolved ? 'Reopen' : 'Mark resolved'}
    </Button>
  )
}

export default SupportThreadStatusButton
