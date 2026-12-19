import useClosePollMutation from '~/mutations/useClosePollMutation'
import {Button} from '~/ui/Button/Button'

interface Props {
  pollId: string
}

const PollCloseButton = ({pollId}: Props) => {
  const [closePoll, submitting] = useClosePollMutation()
  return (
    <Button
      variant='outline'
      size='sm'
      className='ml-auto'
      disabled={submitting}
      onClick={() => closePoll({variables: {pollId}})}
    >
      Close poll
    </Button>
  )
}

export default PollCloseButton
