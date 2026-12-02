import useSetSupportThreadStatusMutation from '../../../mutations/useSetSupportThreadStatusMutation'
import {Button} from '../../../ui/Button/Button'

interface Props {
  threadId: string
  status: 'open' | 'resolved'
}

const SupportThreadStatusButton = ({threadId, status}: Props) => {
  const [execute, submitting] = useSetSupportThreadStatusMutation()
  const isResolved = status === 'resolved'
  const toggleStatus = () => {
    execute({variables: {threadId, status: isResolved ? 'open' : 'resolved'}})
  }
  return (
    <Button variant='outline' size='sm' disabled={submitting} onClick={toggleStatus}>
      {isResolved ? 'Reopen' : 'Mark resolved'}
    </Button>
  )
}

export default SupportThreadStatusButton
