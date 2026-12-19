import {Button} from '../../ui/Button/Button'
import {Tooltip} from '../../ui/Tooltip/Tooltip'
import {TooltipContent} from '../../ui/Tooltip/TooltipContent'
import {TooltipTrigger} from '../../ui/Tooltip/TooltipTrigger'

interface Props {
  draftError: string | null
  isSubmitting: boolean
  onStart: () => void
}

const PollDraftStartButton = (props: Props) => {
  const {draftError, isSubmitting, onStart} = props
  const isDisabled = !!draftError || isSubmitting
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant='secondary'
          size='sm'
          aria-disabled={isDisabled}
          onClick={isDisabled ? undefined : onStart}
          className='h-8 aria-disabled:cursor-default aria-disabled:opacity-50 aria-disabled:hover:bg-sky-500 md:h-7'
        >
          Start poll
        </Button>
      </TooltipTrigger>
      {draftError && <TooltipContent>{draftError}</TooltipContent>}
    </Tooltip>
  )
}

export default PollDraftStartButton
