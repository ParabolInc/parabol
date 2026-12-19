import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import AutoAwesome from '../../ui/icons/AutoAwesome'
import {Spinner} from '../../ui/Spinner/Spinner'
import {Tooltip} from '../../ui/Tooltip/Tooltip'
import {TooltipContent} from '../../ui/Tooltip/TooltipContent'
import {TooltipTrigger} from '../../ui/Tooltip/TooltipTrigger'
import getPollSuggestDisabledReason from '../../utils/polls/getPollSuggestDisabledReason'
import {pollQuickStartClassName} from './PollDraftQuickStarts'

interface Props {
  useAI: boolean
  isSuggesting: boolean
  onSuggest: () => void
}

const PollSuggestButton = (props: Props) => {
  const {useAI, isSuggesting, onSuggest} = props
  const disabledReason = getPollSuggestDisabledReason(useAI)
  const suggest = () => {
    if (disabledReason || isSuggesting) return
    onSuggest()
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          aria-disabled={!!disabledReason}
          aria-busy={isSuggesting}
          onClick={suggest}
          className={cn(
            pollQuickStartClassName,
            'aria-busy:cursor-default aria-busy:opacity-70 aria-busy:hover:bg-surface-input aria-disabled:cursor-default aria-disabled:opacity-50 aria-disabled:hover:bg-surface-input'
          )}
        >
          {isSuggesting ? (
            <Spinner className='h-3.5 w-3.5 text-grape-600 dark:text-fg-primary' />
          ) : (
            <AutoAwesome className='h-3.5 w-3.5 text-grape-500 dark:text-grape-300' />
          )}
          Suggest choices
        </Button>
      </TooltipTrigger>
      {disabledReason && <TooltipContent>{disabledReason}</TooltipContent>}
    </Tooltip>
  )
}

export default PollSuggestButton
