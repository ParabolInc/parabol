import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'

interface Props {
  questionCount: number
  isEnabled: boolean
}

// the composer's Share button, drawn for the demo and the editor; neither can press it
const StandupShareButton = ({questionCount, isEnabled}: Props) => (
  <Button
    asChild
    variant='primary'
    size='md'
    className={cn(
      'cursor-default',
      isEnabled ? 'hover:opacity-100' : 'opacity-50 hover:opacity-50'
    )}
  >
    <span aria-hidden>{questionCount > 1 ? 'Share Responses' : 'Share Response'}</span>
  </Button>
)

export default StandupShareButton
