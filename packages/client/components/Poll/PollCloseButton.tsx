import {Button} from '~/ui/Button/Button'

interface Props {
  isClosing: boolean
  onClose: () => void
}

const PollCloseButton = ({isClosing, onClose}: Props) => (
  <Button variant='outline' size='sm' className='ml-auto' disabled={isClosing} onClick={onClose}>
    Close poll
  </Button>
)

export default PollCloseButton
