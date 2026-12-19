import useSuggestPollMutation from '../../mutations/useSuggestPollMutation'
import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import AutoAwesome from '../../ui/icons/AutoAwesome'
import {Spinner} from '../../ui/Spinner/Spinner'
import {Tooltip} from '../../ui/Tooltip/Tooltip'
import {TooltipContent} from '../../ui/Tooltip/TooltipContent'
import {TooltipTrigger} from '../../ui/Tooltip/TooltipTrigger'
import type {PollSuggestion} from '../../utils/polls/mergePollSuggestion'
import {pollQuickStartClassName} from './PollDraftQuickStarts'

interface Props {
  discussionId: string
  useAI: boolean
  onSuggest: (suggestion: PollSuggestion) => void
}

const PollSuggestButton = (props: Props) => {
  const {discussionId, useAI, onSuggest} = props
  const [suggestPoll, submitting] = useSuggestPollMutation()
  const disabledReason = !window.__ACTION__.hasOpenAI
    ? "AI isn't set up on this Parabol server."
    : !useAI
      ? 'AI features are turned off for your organization.'
      : null
  const isDisabled = !!disabledReason || submitting
  const suggest = () => {
    if (isDisabled) return
    suggestPoll({
      variables: {discussionId},
      onCompleted: ({suggestPoll: suggestion}) => onSuggest(suggestion)
    })
  }
  const iconClassName = 'h-3.5 w-3.5 text-grape-500 dark:text-grape-300'
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          aria-disabled={!!disabledReason}
          aria-busy={submitting}
          onClick={suggest}
          className={cn(
            pollQuickStartClassName,
            'aria-busy:cursor-default aria-busy:opacity-70 aria-disabled:cursor-default aria-disabled:opacity-50 aria-disabled:hover:bg-surface-input'
          )}
        >
          {submitting ? (
            <Spinner className={iconClassName} />
          ) : (
            <AutoAwesome className={iconClassName} />
          )}
          Suggest choices
        </Button>
      </TooltipTrigger>
      {disabledReason && <TooltipContent>{disabledReason}</TooltipContent>}
    </Tooltip>
  )
}

export default PollSuggestButton
