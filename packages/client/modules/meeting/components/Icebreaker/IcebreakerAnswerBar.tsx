import {Button} from '../../../../ui/Button/Button'

interface Props {
  label: string
  answerStatus: string
  onOpen: () => void
}

const IcebreakerAnswerBar = ({label, answerStatus, onOpen}: Props) => (
  <Button
    variant='flat'
    onClick={onOpen}
    className='sticky bottom-0 flex h-auto w-full justify-between rounded-none border-hairline border-t bg-surface-card px-4 py-3 text-sm sm:hidden'
  >
    <span className='font-semibold text-fg-primary'>{label}</span>
    <span className='font-normal text-fg-secondary'>{answerStatus}</span>
  </Button>
)

export default IcebreakerAnswerBar
